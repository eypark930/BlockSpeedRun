-- Suspicious Sand and Suspicious Gravel were left out of the catalog as unobtainable, but both drop as
-- items after falling for more than 30 seconds. Skipped if an admin has already added them by hand.
INSERT INTO `block` (`id`, `name`, `category`)
SELECT 'b2787081-d670-4868-986d-b1ee66c758d9', 'Suspicious Sand', 'Natural'
WHERE NOT EXISTS (SELECT 1 FROM `block` WHERE lower(`name`) = 'suspicious sand');
--> statement-breakpoint
INSERT INTO `block` (`id`, `name`, `category`)
SELECT 'da321e95-5758-4457-822e-f815a26c35a7', 'Suspicious Gravel', 'Natural'
WHERE NOT EXISTS (SELECT 1 FROM `block` WHERE lower(`name`) = 'suspicious gravel');
