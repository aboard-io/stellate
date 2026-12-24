-- Core catalog schema
CREATE TABLE authors (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  country TEXT
);

CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES authors(id),
  title TEXT NOT NULL,
  published_year INTEGER,
  isbn TEXT UNIQUE
);

CREATE INDEX idx_books_author ON books (author_id);
CREATE VIEW recent_books AS SELECT id, title FROM books WHERE published_year >= 2020;
