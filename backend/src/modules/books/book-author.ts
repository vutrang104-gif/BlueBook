// Legacy imports can link both a comma-separated byline and its individual authors.
// Suppress only fully represented bylines. Keep the original author IDs for editing.
export const bookAuthorSelect = `COALESCE((
  WITH linked AS (
    SELECT a.name, a.normalized_name FROM book_authors ba
    JOIN authors a ON a.id=ba.author_id WHERE ba.book_id=b.id
  )
  SELECT STRING_AGG(name, ', ' ORDER BY name COLLATE "vi-x-icu")
  FROM linked
  WHERE NOT (normalized_name LIKE '%, %' AND
    string_to_array(normalized_name, ', ') <@ ARRAY(SELECT normalized_name::text FROM linked))
), b.author)`;
