// Location presets for people who don't want to share GPS. Change for your city.
export const CITY = 'Chennai';

export const AREAS = [
  { name: 'Anna Nagar', lat: 13.085, lng: 80.21 },
  { name: 'T. Nagar', lat: 13.0418, lng: 80.2341 },
  { name: 'Velachery', lat: 12.9815, lng: 80.218 },
  { name: 'Adyar', lat: 13.0012, lng: 80.2565 },
  { name: 'Mylapore', lat: 13.0368, lng: 80.2676 },
  { name: 'Tambaram', lat: 12.9249, lng: 80.1 },
  { name: 'Porur', lat: 13.0382, lng: 80.1565 },
  { name: 'Guindy', lat: 13.0067, lng: 80.2206 },
  { name: 'Sholinganallur', lat: 12.901, lng: 80.2279 },
  { name: 'Kodambakkam', lat: 13.0524, lng: 80.2253 },
  { name: 'Perambur', lat: 13.1167, lng: 80.2333 },
  { name: 'Chromepet', lat: 12.9516, lng: 80.1462 },
];

export const DEFAULT_LOCATION = { ...AREAS[1], label: 'T. Nagar' };
