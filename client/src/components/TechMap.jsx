import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { TECH_STATUS } from '../data/categories.js';

function Recenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom ?? map.getZoom());
  }, [center[0], center[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function ClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick?.({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** Map of technicians (coloured by live status), the customer's location and search radius. */
export default function TechMap({ center, radiusKm, technicians = [], highlightId, onClick, className = 'h-80', zoom = 13, extra }) {
  const c = [center.lat, center.lng];
  return (
    <MapContainer center={c} zoom={zoom} className={`z-0 w-full rounded-2xl ring-1 ring-slate-200 ${className}`} scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Recenter center={c} />
      <ClickHandler onClick={onClick} />
      {radiusKm && <Circle center={c} radius={radiusKm * 1000} pathOptions={{ color: '#2553e6', weight: 1.5, fillOpacity: 0.05, dashArray: '6 6' }} />}
      <CircleMarker center={c} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2553e6', fillOpacity: 1 }}>
        <Tooltip>{center.label || 'Your location'}</Tooltip>
      </CircleMarker>
      {technicians.map((t) => (
        <CircleMarker
          key={t.id}
          center={[t.lat, t.lng]}
          radius={t.id === highlightId ? 12 : 8}
          pathOptions={{ color: '#fff', weight: 2, fillColor: TECH_STATUS[t.status].hex, fillOpacity: 1 }}
        >
          <Popup>
            <strong>{t.name}</strong>
            <br />
            {TECH_STATUS[t.status].label}
            {t.distanceKm != null && ` · ${t.distanceKm} km`}
            <br />
            <Link to={`/technicians/${t.id}`}>View profile →</Link>
          </Popup>
        </CircleMarker>
      ))}
      {extra}
    </MapContainer>
  );
}
