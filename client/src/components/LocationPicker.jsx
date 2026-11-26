import { useState } from 'react';
import { AREAS } from '../data/areas.js';
import { useToast } from '../context/Toast.jsx';
import { getPosition } from '../lib/format.js';
import TechMap from './TechMap.jsx';
import { Button, inputClass } from './ui.jsx';

/** Choose a location via GPS, an area preset, or by tapping the map. */
export default function LocationPicker({ value, onChange, showMap = true, mapClass = 'h-56' }) {
  const flash = useToast();
  const [locating, setLocating] = useState(false);

  const useGps = async () => {
    setLocating(true);
    try {
      const p = await getPosition();
      onChange({ ...p, label: 'Current location' });
    } catch (e) {
      flash(e.message, 'error');
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={useGps} disabled={locating}>
          {locating ? 'Locating…' : '📍 Use current location'}
        </Button>
        <select
          className={`${inputClass} w-auto py-1.5`}
          value={AREAS.some((a) => a.name === value?.label) ? value.label : ''}
          onChange={(e) => {
            const a = AREAS.find((x) => x.name === e.target.value);
            if (a) onChange({ lat: a.lat, lng: a.lng, label: a.name });
          }}
          aria-label="Choose area"
        >
          <option value="">Choose area…</option>
          {AREAS.map((a) => (
            <option key={a.name} value={a.name}>{a.name}</option>
          ))}
        </select>
      </div>
      {value && (
        <p className="text-xs text-slate-500">
          📍 {value.label || 'Selected point'} ({value.lat.toFixed(4)}, {value.lng.toFixed(4)}){showMap && ' · tap the map to adjust'}
        </p>
      )}
      {showMap && value && (
        <TechMap center={value} className={mapClass} zoom={14} onClick={(p) => onChange({ ...p, label: 'Pinned on map' })} />
      )}
    </div>
  );
}
