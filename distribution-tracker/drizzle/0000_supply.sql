CREATE TABLE staff (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,role TEXT NOT NULL CHECK(role IN ('admin','campus')),college TEXT,created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE colleges (id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE);
--> statement-breakpoint
CREATE TABLE staff_invites (email TEXT PRIMARY KEY,college TEXT NOT NULL REFERENCES colleges(id),created TEXT NOT NULL,accepted TEXT);
--> statement-breakpoint
CREATE TABLE settings (college TEXT PRIMARY KEY REFERENCES colleges(id),config TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE orders (id TEXT PRIMARY KEY,college TEXT NOT NULL REFERENCES colleges(id),student TEXT NOT NULL,phone TEXT NOT NULL,department TEXT NOT NULL,extra TEXT NOT NULL,invoice TEXT NOT NULL,items TEXT NOT NULL,created TEXT NOT NULL,payment TEXT NOT NULL DEFAULT 'Unverified',receipt TEXT NOT NULL DEFAULT '',amount REAL,verified_by TEXT,verified_at TEXT,collection TEXT NOT NULL DEFAULT 'Pending',updated TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE audit (id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,entity TEXT NOT NULL,created TEXT NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX invoice_student_unique ON orders(college,lower(invoice),lower(student));
--> statement-breakpoint
CREATE INDEX orders_created ON orders(college,created DESC);
--> statement-breakpoint
CREATE INDEX orders_invoice ON orders(college,invoice COLLATE NOCASE);
--> statement-breakpoint
CREATE INDEX orders_department_status ON orders(college,department,payment,collection);
