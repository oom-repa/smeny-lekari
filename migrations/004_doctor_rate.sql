-- Dvě částky u služby: rate = cena pro nemocnici, doctor_rate = odměna lékaře (stejný typ sazby).
-- Výchozí odměnu při vypsání počítá appka (lib/pricing.ts), admin ji může upravit.
-- Stávající služby dostanou odměnu rovnou ceně.
ALTER TABLE shifts ADD COLUMN doctor_rate integer;
UPDATE shifts SET doctor_rate = rate;
ALTER TABLE shifts ALTER COLUMN doctor_rate SET NOT NULL;
