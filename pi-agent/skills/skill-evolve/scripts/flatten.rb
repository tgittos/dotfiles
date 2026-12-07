# frozen_string_literal: true

# Flatten a Claude Code session transcript (JSONL) into a readable digest
# for trace analysis. Keeps user messages verbatim (they carry the
# correction/friction signal), truncates assistant text and tool traffic,
# skips thinking blocks, and caps output at 15,000 chars by eliding
# middle entries (non-user entries first).
#
# Usage: ruby flatten.rb <transcript.jsonl>

require "json"
require "time"

CAP = 15_000
TOOL_ARG_MAX = 300
TOOL_RESULT_MAX = 300
ASSISTANT_TEXT_MAX = 600

path = ARGV[0] or abort "usage: flatten.rb <transcript.jsonl>"
session_id = File.basename(path, ".jsonl")

entries = []       # {text:, sticky:}
skills = []
timestamps = []
user_count = 0

def truncate(str, max)
  s = str.to_s.gsub(/\s+/, " ").strip
  s.length > max ? "#{s[0, max]}…" : s
end

def result_text(content)
  case content
  when String then content
  when Array then content.map { |b| b.is_a?(Hash) ? b["text"] : b.to_s }.join(" ")
  else content.to_s
  end
end

File.foreach(path) do |line|
  rec = JSON.parse(line) rescue next
  side = rec["isSidechain"] ? "~" : ""
  timestamps << rec["timestamp"] if rec["timestamp"]

  case rec["type"]
  when "user"
    content = rec.dig("message", "content")
    if content.is_a?(String)
      user_count += 1
      entries << { text: "## User\n#{side}#{content.strip}", sticky: true }
    elsif content.is_a?(Array)
      content.each do |block|
        next unless block["type"] == "tool_result"
        err = block["is_error"] ? "ERROR " : ""
        entries << { text: "#{side}[result] #{err}#{truncate(result_text(block["content"]), TOOL_RESULT_MAX)}", sticky: block["is_error"] }
      end
    end
  when "assistant"
    (rec.dig("message", "content") || []).each do |block|
      case block["type"]
      when "text"
        entries << { text: "## Assistant\n#{side}#{truncate(block["text"], ASSISTANT_TEXT_MAX)}", sticky: false }
      when "tool_use"
        skills << block.dig("input", "skill") if block["name"] == "Skill"
        entries << { text: "#{side}[tool] #{block["name"]} #{truncate(JSON.generate(block["input"] || {}), TOOL_ARG_MAX)}", sticky: false }
      end
    end
  end
end

times = timestamps.minmax.map { |t| Time.parse(t).strftime("%Y-%m-%d %H:%M") rescue t } rescue ["?", "?"]
header = <<~HDR
  # Session #{session_id}
  Span: #{times[0]} → #{times[1]}
  User messages: #{user_count}
  Skills invoked: #{skills.uniq.empty? ? "none" : skills.uniq.join(", ")}
  (~ prefix = subagent sidechain)
HDR

budget = CAP - header.bytesize - 50
render = ->(list) { list.map { |e| e[:text] }.join("\n") }

# Elide the middle in one pass: keep head, tail, and sticky entries
# (user messages, errors), marking each gap. If still over budget, drop
# survivors from the middle outward.
if render.call(entries).bytesize > budget
  keep = ((0...15).to_a + ((entries.length - 30)...entries.length).to_a +
          entries.each_index.select { |i| entries[i][:sticky] })
         .uniq.select { |i| i.between?(0, entries.length - 1) }.sort
  entries = keep.each_cons(2).with_object([entries[keep.first]]) do |(a, b), acc|
    acc << { text: "[…elided…]", sticky: true } if b > a + 1
    acc << entries[b]
  end
  until render.call(entries).bytesize <= budget || entries.length <= 4
    entries.delete_at(entries.length / 2)
    entries[entries.length / 2] = { text: "[…elided…]", sticky: true }
  end
end

out = header + "\n" + render.call(entries)
puts out.byteslice(0, CAP - 1).scrub("")
