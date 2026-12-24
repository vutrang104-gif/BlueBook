const bookPurchasablePredicate = (bookAlias: string, categoryAlias: string) =>
  `${bookAlias}.is_active=TRUE AND COALESCE(${categoryAlias}.is_active,FALSE)=TRUE AND ${bookAlias}.stock>0 AND ${bookAlias}.release_status<>'cancelled' AND (${bookAlias}.release_status<>'scheduled' OR ${bookAlias}.release_at<=NOW())`;

// Queries using these projections must join books b and categories c.
export const bookAvailabilitySelect = `b.release_status,b.release_at,b.is_active,c.is_active AS category_is_active,
  (b.release_status='scheduled' AND b.release_at>NOW()) AS is_upcoming,
  (${bookPurchasablePredicate('b', 'c')}) AS is_purchasable`;

export const bookBadgeSelect = `EXISTS (SELECT 1 FROM (
    SELECT new_book.id
    FROM books new_book
    JOIN categories new_category ON new_category.id = new_book.category_id
    WHERE ${bookPurchasablePredicate('new_book', 'new_category')}
      AND COALESCE(new_book.release_at, new_book.created_at) >= NOW() - INTERVAL '30 days'
      AND COALESCE(new_book.release_at, new_book.created_at) <= NOW()
    ORDER BY COALESCE(new_book.release_at, new_book.created_at) DESC, new_book.id DESC
    LIMIT 12
  ) new_books WHERE new_books.id = b.id) AS is_new,
  EXISTS (SELECT 1 FROM (
    SELECT oi.book_id
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN books ranked_book ON ranked_book.id = oi.book_id
    JOIN categories ranked_category ON ranked_category.id = ranked_book.category_id
    WHERE o.status = 'completed'
      AND ${bookPurchasablePredicate('ranked_book', 'ranked_category')}
    GROUP BY oi.book_id
    HAVING SUM(oi.quantity) >= 3
    ORDER BY SUM(oi.quantity) DESC, oi.book_id DESC
    LIMIT 5
  ) hot_books WHERE hot_books.book_id = b.id) AS is_hot`;
