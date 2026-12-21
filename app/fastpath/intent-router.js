// Local <1ms intent router for common file, folder, clipboard, time, and window
// commands so Arora executes them immediately without cloud latency.
function matchFastIntent(text) {
  if (!text) return undefined;
  const trimmed = text.trim();

  if (
    /^(?:read|show|check|get|what(?:'s| is) (?:on|in) (?:my )?) ?clipboard$/i.test(
      trimmed,
    )
  ) {
    return { action: "read_clipboard" };
  }

  const copyMatch =
    /^(?:copy (?:to clipboard )?|write to clipboard )(.+)$/i.exec(trimmed);
  if (copyMatch && copyMatch[1].trim() && !/^(?:that|this|it)$/i.test(copyMatch[1].trim())) {
    return { action: "write_clipboard", text: copyMatch[1].trim() };
  }

  if (
    /^(?:what(?:'s| is) the time|what time is it|current time|tell me the time)$/i.test(
      trimmed,
    )
  ) {
    return { action: "get_time" };
  }

  if (
    /^(?:list|show) (?:all )?(?:open )?windows$|^what windows are open$/i.test(
      trimmed,
    )
  ) {
    return { action: "list_windows" };
  }

  const folderMatch =
    /^(?:create|make|new) (?:a )?(?:folder|directory)(?: named| called)? (.+)$/i.exec(
      trimmed,
    );
  if (folderMatch && folderMatch[1].trim()) {
    return { action: "create_folder", text: folderMatch[1].trim() };
  }

  const fileMatch =
    /^(?:create|make|new) (?:a )?(?:text )?file(?: named| called)? (.+)$/i.exec(
      trimmed,
    );
  if (fileMatch && fileMatch[1].trim()) {
    return { action: "create_file", text: fileMatch[1].trim() };
  }

  const searchMatch =
    /^(?:find|search|locate) (?:a |the )?(?:file|folder)(?: named| called| for)? (.+)$/i.exec(
      trimmed,
    );
  if (searchMatch && searchMatch[1].trim()) {
    return { action: "search_files", text: searchMatch[1].trim() };
  }

  return undefined;
}

module.exports = { matchFastIntent };
