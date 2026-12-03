/**
 * Placeholder data for the overview's People Served chart.
 *
 * People served are measured by county, not zip code. Until the backend records
 * outcomes by county, this file is the chart's only source. Replace the import
 * of `PEOPLE_SERVED_BY_COUNTY` with real data when it arrives — the chart takes
 * the same shape either way.
 *
 * How the numbers were made, so they read as realistic:
 * each named county is 0.5% of its 2020 Census population (rounded), which
 * keeps the slices in proportion to the real counties. "Other" stands in for the
 * remaining counties served and is an illustrative figure, not derived.
 *
 *   County     2020 Census   × 0.5%
 *   Knox         478,971     2,395
 *   Blount       135,280       676
 *   Sevier        98,380       492
 *   Anderson      77,123       386
 *   Loudon        54,886       274
 *   Jefferson     54,683       273
 */

import type { PeopleServedByCounty } from "../types";

export const PEOPLE_SERVED_BY_COUNTY: readonly PeopleServedByCounty[] = [
  { county: "Knox", peopleServed: 2395 },
  { county: "Blount", peopleServed: 676 },
  { county: "Sevier", peopleServed: 492 },
  { county: "Anderson", peopleServed: 386 },
  { county: "Loudon", peopleServed: 274 },
  { county: "Jefferson", peopleServed: 273 },
  { county: "Other", peopleServed: 450 },
];
