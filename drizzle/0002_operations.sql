CREATE TABLE revisions (
 space TEXT NOT NULL CHECK(space IN ('demo','work')),
 revision INTEGER NOT NULL CHECK(revision>=0),
 actor TEXT NOT NULL, action TEXT NOT NULL, stamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(space,revision)
);
--> statement-breakpoint
CREATE TABLE records (
 space TEXT NOT NULL, kind TEXT NOT NULL, entity INTEGER NOT NULL CHECK(entity>0),
 revision INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data) AND json_extract(data,'$.id')=entity),
 PRIMARY KEY(space,kind,entity),
 FOREIGN KEY(space,revision) REFERENCES revisions(space,revision)
);
--> statement-breakpoint
CREATE UNIQUE INDEX product_sku ON records(space,lower(trim(json_extract(data,'$.sku')))) WHERE kind='Products';
--> statement-breakpoint
CREATE INDEX record_date ON records(space,kind,json_extract(data,'$.date'));
--> statement-breakpoint
CREATE TABLE change_log (
 space TEXT NOT NULL, revision INTEGER NOT NULL, kind TEXT NOT NULL, entity INTEGER NOT NULL,
 prior TEXT, PRIMARY KEY(space,revision,kind,entity),
 FOREIGN KEY(space,revision) REFERENCES revisions(space,revision)
);
--> statement-breakpoint
CREATE TABLE members (
 email TEXT PRIMARY KEY, identity TEXT UNIQUE, role TEXT NOT NULL CHECK(role IN ('Manager','Sales','Fulfillment','Analyst')),
 suspended INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE security_events (
 id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, stamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE courier_config (id INTEGER PRIMARY KEY CHECK(id=1), sealed TEXT NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE parcels (
 invoice TEXT PRIMARY KEY, order_id INTEGER NOT NULL UNIQUE, revision INTEGER NOT NULL,
 state TEXT NOT NULL, tracking TEXT, consignment TEXT, delivery TEXT,
 actor TEXT NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE parcel_events (
 id INTEGER PRIMARY KEY, invoice TEXT NOT NULL REFERENCES parcels(invoice), actor TEXT NOT NULL,
 event TEXT NOT NULL, stamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
