CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','staff','parent')), family_id TEXT, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE families (id TEXT PRIMARY KEY, name TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0 CHECK(demo IN (0,1)));
--> statement-breakpoint
CREATE TABLE students (id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id), name TEXT NOT NULL, grade TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX students_family ON students(family_id);
--> statement-breakpoint
CREATE TABLE attendance (student_id TEXT NOT NULL REFERENCES students(id), date TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('Present','Absent','Late','Excused')), updated_at TEXT NOT NULL, PRIMARY KEY(student_id,date));
--> statement-breakpoint
CREATE TABLE marks (id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), subject TEXT NOT NULL, assessment TEXT NOT NULL, scored REAL NOT NULL, total REAL NOT NULL CHECK(total>0 AND scored>=0 AND scored<=total), date TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(student_id,subject,assessment,date));
--> statement-breakpoint
CREATE TABLE requests (id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id), student_id TEXT REFERENCES students(id), topic TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('Open','In progress','Resolved')), staff_reply TEXT NOT NULL DEFAULT '', internal_note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX requests_family ON requests(family_id);
--> statement-breakpoint
CREATE TABLE invites (email TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('staff','parent')), family_id TEXT REFERENCES families(id), created_at TEXT NOT NULL, accepted_at TEXT);
--> statement-breakpoint
CREATE TABLE audit_log (id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, created_at TEXT NOT NULL);
