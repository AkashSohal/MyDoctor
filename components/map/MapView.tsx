'use client'

import * as React from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { cn, formatDistance } from '@/lib/utils'
import { formatDoctorName, getSpecializationName } from '@/lib/utils/doctor'
import { isValidCoords, resolveDoctorCoords } from '@/lib/utils/location'
import { Doctor } from '@/lib/types'
import { MapPin, Stethoscope, Star, Building2 } from 'lucide-react'
import L from 'leaflet'

// Serve marker assets from the local bundle instead of a third-party CDN.
const markerIconUrl = new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href
const markerIcon2xUrl = new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href
const markerShadowUrl = new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href

const DefaultIcon = L.icon({
  iconUrl: markerIconUrl,
  iconRetinaUrl: markerIcon2xUrl,
  shadowUrl: markerShadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})
L.Marker.prototype.options.icon = DefaultIcon

const DoctorIcon = L.divIcon({
  className: 'doctor-marker',
  html: `
    <div class="doctor-marker-inner">
      <div class="doctor-marker-icon">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
      </div>
    </div>
  `,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  popupAnchor: [0, -36],
})

const UserIcon = L.divIcon({
  className: 'user-marker',
  html: `
    <div class="user-marker-inner">
      <div class="user-marker-pulse"></div>
      <div class="user-marker-dot"></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

const HospitalIcon = L.divIcon({
  className: 'hospital-marker',
  html: `
    <div class="hospital-marker-inner">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2z"/>
        <path d="M12 15v4M12 11h.01M12 7h.01"/>
        <path d="M9 3v2M15 3v2"/>
      </svg>
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
})

function MapRecenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap()
  React.useEffect(() => {
    map.setView(center, zoom)
  }, [map, center[0], center[1], zoom]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

interface DoctorMarkerProps {
  doctor: Doctor
  coords: { latitude: number; longitude: number }
  onClick?: () => void
  onGetDirections?: () => void
}

function DoctorMarker({ doctor, coords, onClick, onGetDirections }: DoctorMarkerProps) {
  return (
    <Marker position={[coords.latitude, coords.longitude]} icon={DoctorIcon}>
      <Popup autoClose={false} closeOnClick={false} className="doctor-popup">
        <div className="min-w-[210px] p-2.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary-100">
              <Stethoscope className="h-4 w-4 text-primary-700" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="truncate font-semibold text-secondary-900">
                {formatDoctorName(doctor.full_name)}
              </h4>
              <p className="truncate text-xs text-secondary-500">
                {getSpecializationName(doctor)}
              </p>
              <div className="mt-1 flex items-center gap-2 text-xs text-secondary-500">
                {doctor.rating_average > 0 && (
                  <span className="flex items-center gap-1">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {doctor.rating_average.toFixed(1)}
                  </span>
                )}
                {doctor.distance_km != null && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {formatDistance(doctor.distance_km)}
                  </span>
                )}
              </div>
              {doctor.hospitals && doctor.hospitals.length > 0 && (
                <p className="mt-1 truncate text-xs text-secondary-500">
                  <Building2 className="mr-1 inline h-3 w-3" />
                  {doctor.hospitals[0].name}
                </p>
              )}
            </div>
          </div>
          {(onClick || onGetDirections) && (
            <div className="mt-2.5 flex items-center gap-2 border-t border-secondary-100 pt-2">
              {onClick && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onClick()
                  }}
                  className="flex-1 text-center text-xs font-semibold text-primary-700 hover:text-primary-800"
                >
                  View Profile
                </button>
              )}
              {onGetDirections && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onGetDirections()
                  }}
                  className="flex-1 text-center text-xs font-medium text-secondary-600 hover:text-secondary-900"
                >
                  Directions
                </button>
              )}
            </div>
          )}
        </div>
      </Popup>
    </Marker>
  )
}

interface MapViewProps {
  doctors: Doctor[]
  userLocation?: { lat: number; lng: number } | null
  hospitals?: { id: string; name: string; latitude: number; longitude: number }[]
  selectedDoctorId?: string
  onDoctorClick?: (doctor: Doctor) => void
  onHospitalClick?: (hospitalId: string) => void
  onGetDirections?: (doctor: Doctor) => void
  className?: string
  height?: string
}

export function MapView({
  doctors,
  userLocation,
  hospitals = [],
  onDoctorClick,
  onHospitalClick,
  onGetDirections,
  className,
  height = '500px',
}: MapViewProps) {
  const doctorPoints = React.useMemo(
    () =>
      doctors
        .map((doctor) => ({
          doctor,
          coords: resolveDoctorCoords(doctor, {
            refLat: userLocation?.lat,
            refLng: userLocation?.lng,
          }),
        }))
        .filter(
          (item): item is { doctor: Doctor; coords: { latitude: number; longitude: number } } =>
            item.coords !== null
        ),
    [doctors, userLocation?.lat, userLocation?.lng]
  )

  const validHospitals = React.useMemo(
    () => hospitals.filter((h) => isValidCoords(h.latitude, h.longitude)),
    [hospitals]
  )

  const hasUserLocation = Boolean(
    userLocation && isValidCoords(userLocation.lat, userLocation.lng)
  )

  const mapCenter = React.useMemo<[number, number]>(() => {
    if (hasUserLocation && userLocation) {
      return [userLocation.lat, userLocation.lng]
    }
    if (doctorPoints.length > 0) {
      const avgLat =
        doctorPoints.reduce((sum, p) => sum + p.coords.latitude, 0) / doctorPoints.length
      const avgLng =
        doctorPoints.reduce((sum, p) => sum + p.coords.longitude, 0) / doctorPoints.length
      return [avgLat, avgLng]
    }
    if (validHospitals.length > 0) {
      return [validHospitals[0].latitude, validHospitals[0].longitude]
    }
    return [12.9716, 77.5946]
  }, [hasUserLocation, userLocation, doctorPoints, validHospitals])

  const mapZoom = hasUserLocation || doctorPoints.length === 1 ? 13 : 12

  return (
    <div
      className={cn('overflow-hidden rounded-xl border border-secondary-200', className)}
      style={{ height }}
    >
      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        scrollWheelZoom={true}
        style={{ width: '100%', height: '100%' }}
      >
        <MapRecenter center={mapCenter} zoom={mapZoom} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {hasUserLocation && userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]} icon={UserIcon}>
            <Popup>
              <div className="p-2">
                <p className="text-sm font-medium text-secondary-900">Your Location</p>
              </div>
            </Popup>
          </Marker>
        )}

        {validHospitals.map((hospital) => (
          <Marker
            key={hospital.id}
            position={[hospital.latitude, hospital.longitude]}
            icon={HospitalIcon}
          >
            <Popup>
              <div className="min-w-[180px] p-2">
                <h4 className="font-semibold text-secondary-900">{hospital.name}</h4>
                {onHospitalClick ? (
                  <button
                    type="button"
                    onClick={() => onHospitalClick(hospital.id)}
                    className="mt-2 text-xs font-semibold text-primary-700 hover:text-primary-800"
                  >
                    View Hospital
                  </button>
                ) : (
                  <a
                    href={`/hospitals/${encodeURIComponent(hospital.id)}`}
                    className="mt-2 inline-block text-xs font-semibold text-primary-700 hover:text-primary-800"
                  >
                    View Hospital
                  </a>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {doctorPoints.map(({ doctor, coords }) => (
          <DoctorMarker
            key={doctor.id}
            doctor={doctor}
            coords={coords}
            onClick={onDoctorClick ? () => onDoctorClick(doctor) : undefined}
            onGetDirections={onGetDirections ? () => onGetDirections(doctor) : undefined}
          />
        ))}
      </MapContainer>

      <style jsx global>{`
        .doctor-marker-inner {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: white;
          border: 3px solid #1f6157;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 8px rgba(0,0,0,0.2);
          transition: all 0.2s;
        }
        .doctor-marker:hover .doctor-marker-inner {
          transform: scale(1.1);
          box-shadow: 0 4px 16px rgba(31, 97, 87, 0.35);
        }
        .doctor-marker-icon {
          color: #1f6157;
        }
        .user-marker-inner {
          position: relative;
          width: 24px;
          height: 24px;
        }
        .user-marker-pulse {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: #1f6157;
          animation: pulse 2s infinite;
          opacity: 0.6;
        }
        .user-marker-dot {
          position: absolute;
          inset: 4px;
          border-radius: 50%;
          background: #1f6157;
          border: 3px solid white;
        }
        @keyframes pulse {
          0% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.5); opacity: 0.3; }
          100% { transform: scale(1); opacity: 0.6; }
        }
        .hospital-marker-inner {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #dc2626;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 8px rgba(0,0,0,0.2);
          color: white;
        }
        .doctor-popup .leaflet-popup-content-wrapper {
          border-radius: 12px;
          padding: 0;
        }
        .doctor-popup .leaflet-popup-content {
          margin: 0;
        }
        .doctor-popup .leaflet-popup-tip {
          background: white;
        }
      `}</style>
    </div>
  )
}

export function MiniMap({
  doctor,
  className,
}: {
  doctor: Doctor
  className?: string
}) {
  const coords = resolveDoctorCoords(doctor)
  if (!coords) return null

  return (
    <div
      className={cn('overflow-hidden rounded-xl border border-secondary-200', className)}
      style={{ height: '200px' }}
    >
      <MapContainer
        center={[coords.latitude, coords.longitude]}
        zoom={15}
        scrollWheelZoom={false}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[coords.latitude, coords.longitude]} icon={DoctorIcon} />
      </MapContainer>
    </div>
  )
}