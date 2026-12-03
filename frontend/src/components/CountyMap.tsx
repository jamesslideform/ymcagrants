import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { geoMercator, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

import { formatNumber } from "../format";
import type { PeopleServedByCounty } from "../types";

/**
 * East Tennessee's 33 counties, per Tenn. Code Ann. § 4-1-202. Sequatchie is
 * often thought of as East Tennessee but is legally in Middle Tennessee, so it
 * isn't drawn. To change the region, change this list.
 */
const EAST_TENNESSEE: readonly string[] = [
  "Anderson", "Bledsoe", "Blount", "Bradley", "Campbell", "Carter", "Claiborne",
  "Cocke", "Cumberland", "Grainger", "Greene", "Hamblen", "Hamilton", "Hancock",
  "Hawkins", "Jefferson", "Johnson", "Knox", "Loudon", "McMinn", "Marion", "Meigs",
  "Monroe", "Morgan", "Polk", "Rhea", "Roane", "Scott", "Sevier", "Sullivan",
  "Unicoi", "Union", "Washington",
];

/** Tennessee's state FIPS code: every county id starts with it. */
const TENNESSEE_FIPS = "47";

const WIDTH = 960;
const HEIGHT = 420;

/** The light and dark ends of the shading: more people served, darker. */
const LIGHT = [0xec, 0xe5, 0xf4]; // --brand-tint
const DARK = [0x5c, 0x2e, 0x91]; // --brand
const NO_DATA = "#cfd6d9";

type CountyFeature = Feature<Geometry, { name: string }>;

interface Hover {
  name: string;
  peopleServed: number | null;
  x: number;
  y: number;
}

/**
 * Lighter for fewer people, darker for more. A square-root scale, so one large
 * county doesn't wash every other county out to the lightest shade.
 */
function shade(value: number, max: number): string {
  const t: number = max === 0 ? 0 : Math.sqrt(value / max);
  const mix = (i: number): number => Math.round(LIGHT[i] + (DARK[i] - LIGHT[i]) * t);
  return `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
}

/**
 * East Tennessee by county, shaded by people served. The county outlines
 * (Census Bureau, via us-atlas) are large, so they load only when the map does.
 */
export function CountyMap({ counties }: { counties: readonly PeopleServedByCounty[] }) {
  const [region, setRegion] = useState<CountyFeature[] | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  useEffect(() => {
    let isCurrent = true;
    import("us-atlas/counties-10m.json").then((module) => {
      const topology = module.default as unknown as Topology<{
        counties: GeometryCollection<{ name: string }>;
      }>;
      const all = feature(topology, topology.objects.counties) as FeatureCollection<
        Geometry,
        { name: string }
      >;
      const wanted = new Set(EAST_TENNESSEE);
      if (isCurrent) {
        setRegion(
          all.features.filter(
            (county) =>
              String(county.id).startsWith(TENNESSEE_FIPS) &&
              wanted.has(county.properties.name),
          ),
        );
      }
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const served = new Map<string, number>(
    counties.map((row) => [row.county, row.peopleServed]),
  );
  const max: number = Math.max(0, ...served.values());

  if (!region) {
    return <div className="county-map county-map--loading" aria-busy="true" />;
  }

  const projection = geoMercator().fitSize([WIDTH, HEIGHT], {
    type: "FeatureCollection",
    features: region,
  });
  const path = geoPath(projection);

  function track(event: MouseEvent<SVGPathElement>, county: CountyFeature): void {
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!box) {
      return;
    }
    setHover({
      name: county.properties.name,
      peopleServed: served.get(county.properties.name) ?? null,
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    });
  }

  return (
    <div className="county-map">
      <svg
        className="county-map__svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Map of East Tennessee counties shaded by people served. ${counties
          .filter((row) => served.has(row.county) && EAST_TENNESSEE.includes(row.county))
          .map((row) => `${row.county} ${formatNumber(row.peopleServed)}`)
          .join(", ")}.`}
        onMouseLeave={() => setHover(null)}
      >
        {region.map((county) => {
          const value: number | undefined = served.get(county.properties.name);
          const isHovered: boolean = hover?.name === county.properties.name;
          return (
            <path
              key={String(county.id)}
              d={path(county) ?? undefined}
              className={isHovered ? "county-map__county county-map__county--hover" : "county-map__county"}
              fill={value === undefined ? NO_DATA : shade(value, max)}
              onMouseMove={(event) => track(event, county)}
            />
          );
        })}
      </svg>

      {hover ? (
        <div className="chart-tooltip county-map__tooltip" style={{ left: hover.x, top: hover.y }}>
          <strong>{hover.name} County</strong>
          <span className="muted muted--inline">
            {hover.peopleServed === null
              ? "No data"
              : `${formatNumber(hover.peopleServed)} people served`}
          </span>
        </div>
      ) : null}

      <div className="county-map__legend">
        <span>People served</span>
        <span>{formatNumber(0)}</span>
        <span
          className="county-map__ramp"
          style={{ background: `linear-gradient(to right, ${shade(0, 1)}, ${shade(1, 1)})` }}
        />
        <span>{formatNumber(max)}</span>
        <span className="county-map__no-data">
          <span className="summary-pie__swatch" style={{ background: NO_DATA }} />
          No data
        </span>
      </div>
    </div>
  );
}
