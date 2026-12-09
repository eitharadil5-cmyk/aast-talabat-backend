import { z } from "zod";

/** Lenient UUID check (zod 4's z.uuid() rejects seeded ids such as
 *  11111111-1111-1111-1111-111111111111). Postgres validates for real. */
export const uuid = () => z.guid();

export const httpUrl = () => z.url({ protocol: /^https?$/ }).max(2000);
