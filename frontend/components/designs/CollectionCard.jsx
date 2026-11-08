"use client";

import Link from "next/link";
import DesignThumb from "@/components/designs/DesignThumb";
import Icon from "@/components/ui/Icon";
import { TONES } from "@/components/designs/SaveToCollectionModal";
import { useStore } from "@/lib/store";
import { timeAgo } from "@/lib/util";

export default function CollectionCard({ collection, index = 0 }) {
  const { getProject } = useStore();
  const items = collection.designIds.map(getProject).filter(Boolean);
  const tone = TONES[collection.tone % TONES.length];

  return (
    <Link href={`/collections/${collection.id}`} className="cc" style={{ "--i": index, "--tone": tone }}>
      <div className="cc-mosaic">
        {[0, 1, 2].map((i) => {
          const p = items[i];
          return (
            <div key={i} className={`cc-tile cc-t${i} ${p ? "" : "cc-empty"}`}>
              {p ? <DesignThumb project={p} /> : <Icon name="plus" size={18} />}
            </div>
          );
        })}
      </div>
      <div className="cc-info">
        <h3>{collection.name}</h3>
        <p>
          {items.length} design{items.length === 1 ? "" : "s"}, created {timeAgo(collection.createdAt)}
        </p>
      </div>
    </Link>
  );
}
