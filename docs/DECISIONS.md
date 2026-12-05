# Decisions

- Keep the public site static and the existing direct URL checker limited to the local Astro dev or Vite preview process.
- Ship 25 public-document searches in six categories. Qualify results with reviewer evidence and use security framework mappings only when the evidence supports them.
- Keep review scopes in browser memory. Saving or loading a review file is an explicit action. Earlier browser data stays under the browser's site-data controls.
- Use the ICANN suffix list supplied with the pinned parser.
- Ship Latin subsets of Bricolage Grotesque, Inter, and JetBrains Mono locally with system fallbacks for other characters. Use Caveat for the handwritten note.
- Display grade and coverage together. The image score card omits the review domain.
- Run the release gates locally and in GitHub Actions. A public deployment requires a configured canonical origin, compatible response headers, and approval.
