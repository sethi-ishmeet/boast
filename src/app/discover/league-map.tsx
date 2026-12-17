"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { distanceKm } from "@/lib/geo";
import type { Point } from "@/lib/geo";

export type Pin = Point & { slug: string; title: string; lines: string[]; href: string; action: string };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function icon(active: boolean): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<span class="boast-pin${active ? " is-active" : ""}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -10],
  });
}

export default function LeagueMap({
  pins,
  me,
  active,
  onSelect,
  refreshKey,
}: {
  pins: Pin[];
  me: Point | null;
  active: string | null;
  onSelect: (slug: string) => void;
  // changes when the map goes from hidden to shown, so it can measure itself again
  refreshKey?: string;
}) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (!element.current) return;
    const created = L.map(element.current, { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(created);
    layer.current = L.layerGroup().addTo(created);
    map.current = created;
    return () => {
      created.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  useEffect(() => {
    const view = map.current;
    const group = layer.current;
    if (!view || !group) return;
    group.clearLayers();
    markers.current.clear();

    // With a known location the map frames the clubs within reach of it.
    const near = me ? pins.filter((pin) => distanceKm(me, pin) <= 100) : [];
    const framed = near.length > 0 ? near : pins;
    const points: L.LatLngTuple[] = framed.map((pin) => [pin.lat, pin.lng]);
    for (const pin of pins) {
      const marker = L.marker([pin.lat, pin.lng], { icon: icon(false), title: pin.title, alt: pin.title });
      marker.bindPopup(
        `<strong>${escapeHtml(pin.title)}</strong><br>${pin.lines.map(escapeHtml).join("<br>")}<br><a href="${pin.href}">${escapeHtml(pin.action)}</a>`,
      );
      marker.on("click", () => select.current(pin.slug));
      marker.addTo(group);
      markers.current.set(pin.slug, marker);
    }
    if (me) {
      L.circleMarker([me.lat, me.lng], { radius: 7, color: "#ffffff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 })
        .bindTooltip("You")
        .addTo(group);
      points.push([me.lat, me.lng]);
    }

    view.invalidateSize();
    if (points.length === 1) view.setView(points[0], 12);
    else if (points.length > 1) view.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 13 });
    else view.setView([44.6, -76.5], 6);
  }, [pins, me, refreshKey]);

  useEffect(() => {
    for (const [slug, marker] of markers.current) {
      marker.setIcon(icon(slug === active));
      marker.setZIndexOffset(slug === active ? 1000 : 0);
    }
  }, [active, pins]);

  return <div ref={element} role="region" aria-label="Map of clubs" className="isolate z-0 h-full w-full rounded-xl" />;
}
