'use client';

interface LocationMapProps {
  latitude: number;
  longitude: number;
  locationName: string;
  postcode: string;
  state: string;
}

export function LocationMap({
  latitude,
  longitude,
  locationName,
  postcode,
  state,
}: LocationMapProps) {
  // Using standard Google Maps URL format - no API key required
  const mapUrl = `https://maps.google.com/maps?ll=${latitude},${longitude}&z=14&t=m&output=embed&hl=en`;

  return (
    <div className="w-full h-64 rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-100">
      <iframe
        width="100%"
        height="100%"
        style={{ border: 0 }}
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        src={mapUrl}
        title={`Map showing ${locationName}, ${state} ${postcode}`}
      />
    </div>
  );
}
