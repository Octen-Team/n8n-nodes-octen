# Changelog

## 0.1.2

- Web Search, Web Search Premier, Broad Search and Image Search have City, Region, Country and Time Zone options, the user's approximate location, as Place Search already had. They are sent as `user_location` with `type` set to `approximate` (inside `search_options` for Broad Search); left empty, nothing is sent.
- Image Search Count accepts up to 30 (was 10).
- The location option descriptions of Place Search now match the other operations.

## 0.1.1

- First release published from GitHub Actions with npm provenance.
- The README and package description now state that this is the official Octen package. No code changes from 0.1.0.

## 0.1.0

- Initial release: the Octen node with eleven operations (Web Search, Web Search Premier, Broad Search, News Search, Business Search, Pulse Search, Place Search, Image Search, Video Search, Design Search and Extract), usable in workflows and as an AI Agent tool, and the Octen API credential.
