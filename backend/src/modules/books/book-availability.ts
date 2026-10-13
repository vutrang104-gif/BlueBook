// Queries using this projection must join books b and categories c.
export const bookAvailabilitySelect = `b.release_status,b.release_at,b.is_active,c.is_active AS category_is_active,
  (b.release_status='scheduled' AND b.release_at>NOW()) AS is_upcoming,
  (b.is_active AND COALESCE(c.is_active,FALSE) AND b.stock>0 AND b.release_status<>'cancelled'
   AND (b.release_status<>'scheduled' OR b.release_at<=NOW())) AS is_purchasable`;
