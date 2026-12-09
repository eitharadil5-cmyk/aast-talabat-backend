import { ReactNode } from "react";
import { money } from "../format";
import type { MenuItem } from "../types";

export function groupByCategory(items: MenuItem[]) {
  const map = new Map<string, MenuItem[]>();
  for (const it of items) {
    const key = it.category || "Other";
    map.set(key, [...(map.get(key) ?? []), it]);
  }
  return [...map.entries()];
}

/** Renders items under category headings. `action` renders the right-hand controls. */
export function MenuGroups({ items, action, headingClass = "" }: {
  items: MenuItem[];
  action?: (item: MenuItem) => ReactNode;
  headingClass?: string;
}) {
  return (
    <>
      {groupByCategory(items).map(([cat, list]) => (
        <div className="menu-section" key={cat}>
          <h3 className={headingClass}>{cat}</h3>
          {list.map((it) => (
            <div className="item" key={it.id}>
              {it.image_url && <img className="img" src={it.image_url} alt="" loading="lazy" />}
              <div style={{ flex: 1 }}>
                <strong>{it.name}</strong>
                {it.description && <div className="small">{it.description}</div>}
                <div className="price">{money(it.price)}</div>
              </div>
              {action?.(it)}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
