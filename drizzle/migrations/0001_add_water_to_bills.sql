ALTER TABLE public.bills ADD COLUMN m3 double precision;
COMMENT ON COLUMN public.bills.m3 IS 'Water consumption in m3 for a water (ADE) bill; NULL for an electricity and gas bill.';