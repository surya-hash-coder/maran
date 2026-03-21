"use client";

import React, { useState, useEffect, useRef } from "react";
import {
    Building2,
    Edit3,
    Check,
    X,
    MapPin,
    Navigation,
    Ruler,
    Crosshair,
    Loader2,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface OfficeLocationData {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    radius: number;
    address?: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

interface FormState {
    name: string;
    latitude: string;
    longitude: string;
    radius: string;
    address: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Safely call toFixed — returns "—" if value is not a finite number */
function safeFixed(val: number | undefined | null, digits = 6): string {
    const n = Number(val);
    return isFinite(n) ? n.toFixed(digits) : "—";
}

function safeNumber(val: number | undefined | null, fallback: number): number {
    const n = Number(val);
    return isFinite(n) && n !== 0 ? n : fallback;
}

/**
 * Unwraps API envelope ({ success, data }) OR plain object.
 * Then normalises field names (camelCase / snake_case) and coerces types.
 */
function normaliseLocation(raw: any): OfficeLocationData {
    // Unwrap envelope if present
    const r = raw?.data ?? raw;
    return {
        id: Number(r.id),
        name: r.name ?? "",
        latitude: parseFloat(r.latitude ?? r.lat ?? 0),
        longitude: parseFloat(r.longitude ?? r.lng ?? r.lon ?? 0),
        radius: parseFloat(r.radius ?? 100),
        address: r.address ?? undefined,
        isActive: r.isActive ?? r.is_active ?? true,
        createdAt: r.createdAt ?? r.created_at ?? new Date().toISOString(),
        updatedAt: r.updatedAt ?? r.updated_at ?? new Date().toISOString(),
    };
}

// ─── Leaflet Map ──────────────────────────────────────────────────────────────

interface LeafletMapProps {
    latitude: number;
    longitude: number;
    radius: number;
    isEditing: boolean;
    onLocationChange?: (lat: number, lng: number) => void;
}

function LeafletMap({ latitude, longitude, radius, isEditing, onLocationChange }: LeafletMapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<any>(null);
    const markerRef = useRef<any>(null);
    const circleRef = useRef<any>(null);
    const isEditingRef = useRef(isEditing);
    const onLocationChangeRef = useRef(onLocationChange);
    const [ready, setReady] = useState(false);

    // Keep refs in sync so map event handlers always have latest values
    useEffect(() => { isEditingRef.current = isEditing; }, [isEditing]);
    useEffect(() => { onLocationChangeRef.current = onLocationChange; }, [onLocationChange]);

    // Inject Leaflet CSS once
    useEffect(() => {
        if (document.getElementById("leaflet-css")) return;
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
    }, []);

    // Initialize map — runs once
    useEffect(() => {
        let alive = true;
        (async () => {
            if (!containerRef.current || mapRef.current) return;
            const L = (await import("leaflet")).default;

            // Fix webpack icon paths
            delete (L.Icon.Default.prototype as any)._getIconUrl;
            L.Icon.Default.mergeOptions({
                iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
                iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
                shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            });

            if (!alive || !containerRef.current) return;

            const map = L.map(containerRef.current, {
                center: [latitude, longitude],
                zoom: 16,
                zoomControl: true,
                attributionControl: true,
                // Disable drag on map so marker drag events don't conflict
                dragging: true,
            });

            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19,
            }).addTo(map);

            // Custom teardrop marker — NOT draggable (we use click-to-move instead)
            const pinIcon = L.divIcon({
                className: "",
                html: `<div style="
                    width:32px;height:32px;
                    background:#1a56db;border:3px solid #fff;
                    border-radius:50% 50% 50% 0;transform:rotate(-45deg);
                    box-shadow:0 4px 14px rgba(26,86,219,0.4);
                    position:relative;
                "><div style="
                    width:9px;height:9px;background:#fff;border-radius:50%;
                    position:absolute;top:50%;left:50%;
                    transform:translate(-50%,-50%) rotate(45deg);
                "></div></div>`,
                iconSize: [32, 32],
                iconAnchor: [16, 32],
            });

            // Marker is NOT draggable — click on map moves it instead
            const marker = L.marker([latitude, longitude], {
                icon: pinIcon,
                draggable: false,
                interactive: false, // prevents marker from blocking map clicks
            }).addTo(map);

            const circle = L.circle([latitude, longitude], {
                radius,
                color: "#1a56db",
                fillColor: "#1a56db",
                fillOpacity: 0.12,
                weight: 2,
                opacity: 0.55,
                interactive: false,
            }).addTo(map);

            // Click anywhere on map to move marker (only in edit mode)
            map.on("click", (e: any) => {
                if (!isEditingRef.current) return;
                const { lat, lng } = e.latlng;
                marker.setLatLng([lat, lng]);
                circle.setLatLng([lat, lng]);
                onLocationChangeRef.current?.(lat, lng);
            });

            mapRef.current = map;
            markerRef.current = marker;
            circleRef.current = circle;
            if (alive) setReady(true);
        })();
        return () => { alive = false; };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Sync props → map whenever lat/lng/radius changes
    useEffect(() => {
        if (!ready || !mapRef.current) return;
        const safeLat = isFinite(latitude) && latitude !== 0 ? latitude : 13.0827;
        const safeLng = isFinite(longitude) && longitude !== 0 ? longitude : 80.2707;
        const safeRad = isFinite(radius) && radius > 0 ? radius : 100;
        const pos: [number, number] = [safeLat, safeLng];
        markerRef.current?.setLatLng(pos);
        circleRef.current?.setLatLng(pos);
        circleRef.current?.setRadius(safeRad);
        mapRef.current.setView(pos, mapRef.current.getZoom(), { animate: true });
    }, [latitude, longitude, radius, ready]);

    // Change map cursor to crosshair in edit mode
    useEffect(() => {
        if (!ready || !mapRef.current) return;
        const container = mapRef.current.getContainer() as HTMLElement;
        container.style.cursor = isEditing ? "crosshair" : "";
        setTimeout(() => mapRef.current?.invalidateSize(), 150);
    }, [isEditing, ready]);

    return (
        <div className="relative w-full h-full">
            <div ref={containerRef} className="w-full h-full" style={{ zIndex: 0 }} />

            {isEditing && ready && (
                <div
                    className="absolute top-3 left-1/2 z-[999] pointer-events-none"
                    style={{ transform: "translateX(-50%)" }}
                >
                    <span className="bg-blue-600 text-white text-xs font-semibold px-4 py-1.5 rounded-full shadow-lg tracking-wide whitespace-nowrap">
                        Click anywhere on the map to move the pin
                    </span>
                </div>
            )}

            {/* Radius badge */}
            <div className="absolute bottom-3 left-3 z-[999] pointer-events-none">
                <div className="bg-white/90 backdrop-blur-sm border border-slate-100 rounded-full px-3 py-1 flex items-center gap-1.5 shadow-sm">
                    <Ruler size={11} className="text-blue-500" />
                    <span className="text-xs font-bold text-slate-600">{radius}m radius</span>
                </div>
            </div>

            {!ready && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-50">
                    <Loader2 size={26} className="text-blue-400 animate-spin" />
                </div>
            )}
        </div>
    );
}

// ─── Field ────────────────────────────────────────────────────────────────────

function Field({
    label, value, onChange, type = "text", placeholder, icon, suffix,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    type?: string;
    placeholder?: string;
    icon?: React.ReactNode;
    suffix?: string;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em]">
                {label}
            </label>
            <div className="relative flex items-center">
                {icon && (
                    <span className="absolute left-3 text-slate-400 pointer-events-none flex items-center">
                        {icon}
                    </span>
                )}
                <input
                    type={type}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    step={type === "number" ? "any" : undefined}
                    className={`w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-sm text-slate-800
                        placeholder-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none
                        focus:ring-2 focus:ring-blue-100 transition-all
                        ${icon ? "pl-9" : "pl-3.5"} ${suffix ? "pr-14" : "pr-3.5"}`}
                />
                {suffix && (
                    <span className="absolute right-3.5 text-[11px] text-slate-400 font-semibold pointer-events-none">
                        {suffix}
                    </span>
                )}
            </div>
        </div>
    );
}

// ─── InfoRow ──────────────────────────────────────────────────────────────────

function InfoRow({
    icon, label, value, mono = false,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    mono?: boolean;
}) {
    return (
        <div className="flex items-center gap-3 py-2.5 border-b border-slate-50 last:border-0">
            <span className="text-slate-300 flex-shrink-0">{icon}</span>
            <span className="text-[11px] text-slate-400 w-20 flex-shrink-0 uppercase tracking-wide font-medium">
                {label}
            </span>
            <span className={`text-sm font-semibold text-slate-700 ml-auto text-right ${mono ? "font-mono text-xs" : ""}`}>
                {value}
            </span>
        </div>
    );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function OfficeLocationManager() {
    const [location, setLocation] = useState<OfficeLocationData | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [form, setForm] = useState<FormState>({
        name: "",
        latitude: "13.0827",
        longitude: "80.2707",
        radius: "100",
        address: "",
    });

    useEffect(() => { fetchLocation(); }, []);

    async function fetchLocation() {
        setLoading(true);
        try {
            const res = await fetch("/api/office-location");
            if (!res.ok) throw new Error("API error");
            const raw = await res.json();
            // Handle both envelope { success, data } and plain object
            const payload = raw?.data ?? raw;
            if (payload && payload.id) {
                setLocation(normaliseLocation(payload));
            } else {
                setLocation(null);
                setIsAdding(true);
            }
        } catch {
            setError("Could not load office location.");
        } finally {
            setLoading(false);
        }
    }

    function populateForm(loc: OfficeLocationData) {
        setForm({
            name: loc.name,
            latitude: safeFixed(loc.latitude, 6),
            longitude: safeFixed(loc.longitude, 6),
            radius: String(safeNumber(loc.radius, 100)),
            address: loc.address ?? "",
        });
    }

    function handleEditClick() {
        if (location) populateForm(location);
        setIsEditing(true);
    }

    function handleCancel() {
        setIsEditing(false);
        setIsAdding(false);
        setError(null);
    }

    function handleMapLocationChange(lat: number, lng: number) {
        setForm((f) => ({ ...f, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }));
    }

    function handleUseCurrentLocation() {
        if (!navigator.geolocation) return setError("Geolocation not supported.");
        navigator.geolocation.getCurrentPosition(
            (pos) =>
                setForm((f) => ({
                    ...f,
                    latitude: pos.coords.latitude.toFixed(6),
                    longitude: pos.coords.longitude.toFixed(6),
                })),
            () => setError("Could not retrieve your location.")
        );
    }

    async function handleSave() {
        const lat = parseFloat(form.latitude);
        const lng = parseFloat(form.longitude);
        const rad = parseFloat(form.radius);
        if (!form.name.trim()) return setError("Office name is required.");
        if (isNaN(lat) || lat < -90 || lat > 90) return setError("Invalid latitude (-90 to 90).");
        if (isNaN(lng) || lng < -180 || lng > 180) return setError("Invalid longitude (-180 to 180).");
        if (isNaN(rad) || rad <= 0) return setError("Radius must be a positive number.");

        setSaving(true);
        setError(null);
        try {
            const payload = {
                name: form.name.trim(),
                latitude: lat,
                longitude: lng,
                radius: rad,
                address: form.address.trim() || null,
            };

            const res = location
                ? await fetch(`/api/office-location/${location.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                })
                : await fetch("/api/office-location", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.message || "Save failed");
            }

            const raw = await res.json();
            // PUT returns { success: true, data: updated } — unwrap via normaliseLocation
            setLocation(normaliseLocation(raw));
            setIsEditing(false);
            setIsAdding(false);
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "An error occurred.");
        } finally {
            setSaving(false);
        }
    }

    const isFormMode = isEditing || isAdding;

    // Safe map coordinates — never 0 or NaN
    const mapLat = isFormMode
        ? safeNumber(parseFloat(form.latitude), location?.latitude ?? 13.0827)
        : safeNumber(location?.latitude, 13.0827);
    const mapLng = isFormMode
        ? safeNumber(parseFloat(form.longitude), location?.longitude ?? 80.2707)
        : safeNumber(location?.longitude, 80.2707);
    const mapRadius = isFormMode
        ? safeNumber(parseFloat(form.radius), location?.radius ?? 100)
        : safeNumber(location?.radius, 100);

    // ── Skeleton ──────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
                <div className="w-full max-w-5xl bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden animate-pulse">
                    <div className="flex">
                        <div className="flex-1 h-[480px] bg-slate-100" />
                        <div className="w-[300px] p-6 space-y-4 border-l border-slate-100">
                            {[1, 2, 3, 4, 5].map((i) => (
                                <div key={i} className="h-11 bg-slate-100 rounded-xl" />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
            <div className="max-w-5xl mx-auto space-y-5">

                {/* ── Header ── */}
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2.5 mb-1">
                            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm shadow-blue-200">
                                <Building2 size={16} className="text-white" />
                            </div>
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Office Location</h1>
                        </div>
                        <p className="text-sm text-slate-400 ml-10">
                            {location
                                ? "Manage your office geofence for attendance tracking"
                                : "Set up your office location to enable geofencing"}
                        </p>
                    </div>
                    {location && !isFormMode && (
                        <button
                            onClick={handleEditClick}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors shadow-sm shadow-blue-200 flex-shrink-0"
                        >
                            <Edit3 size={14} /> Edit Location
                        </button>
                    )}
                </div>

                {/* ── Card ── */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex flex-col lg:flex-row">

                        {/* Map */}
                        <div className="relative lg:flex-1 h-72 sm:h-96 lg:h-[500px]">
                            <LeafletMap
                                latitude={mapLat}
                                longitude={mapLng}
                                radius={mapRadius}
                                isEditing={isFormMode}
                                onLocationChange={isFormMode ? handleMapLocationChange : undefined}
                            />
                        </div>

                        {/* Sidebar */}
                        <div className="w-full lg:w-[300px] border-t lg:border-t-0 lg:border-l border-slate-100 flex flex-col">

                            {/* ── View Mode ── */}
                            {!isFormMode && location && (
                                <div className="p-6 flex flex-col h-full">
                                    <div className="flex items-center gap-2 mb-5">
                                        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${location.isActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${location.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
                                            {location.isActive ? "Active" : "Inactive"}
                                        </div>
                                    </div>

                                    <h2 className="text-lg font-bold text-slate-900 mb-0.5 leading-tight">
                                        {location.name}
                                    </h2>
                                    {location.address
                                        ? <p className="text-xs text-slate-400 mb-5 leading-relaxed">{location.address}</p>
                                        : <div className="mb-5" />
                                    }

                                    <div className="flex-1">
                                        <InfoRow icon={<Navigation size={13} />} label="Latitude" value={safeFixed(location.latitude, 6)} mono />
                                        <InfoRow icon={<Navigation size={13} className="rotate-90" />} label="Longitude" value={safeFixed(location.longitude, 6)} mono />
                                        <InfoRow icon={<Ruler size={13} />} label="Radius" value={`${safeNumber(location.radius, 100)} m`} />
                                        <InfoRow icon={<MapPin size={13} />} label="Address" value={location.address || "—"} />
                                    </div>

                                    <div className="mt-6 pt-4 border-t border-slate-50 space-y-0.5">
                                        <p className="text-[11px] text-slate-300">
                                            Added {new Date(location.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                        </p>
                                        <p className="text-[11px] text-slate-300">
                                            Updated {new Date(location.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* ── Form Mode ── */}
                            {isFormMode && (
                                <div className="p-6 flex flex-col h-full">
                                    <h3 className="text-xs font-bold text-slate-500 mb-5 uppercase tracking-widest">
                                        {isAdding ? "Add Office Location" : "Edit Location"}
                                    </h3>

                                    <div className="space-y-3.5 flex-1">
                                        <Field
                                            label="Office Name"
                                            value={form.name}
                                            onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                                            placeholder="e.g. HQ – Chennai"
                                            icon={<Building2 size={13} />}
                                        />
                                        <Field
                                            label="Address"
                                            value={form.address}
                                            onChange={(v) => setForm((f) => ({ ...f, address: v }))}
                                            placeholder="Street address (optional)"
                                            icon={<MapPin size={13} />}
                                        />
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <Field
                                                label="Latitude"
                                                value={form.latitude}
                                                onChange={(v) => setForm((f) => ({ ...f, latitude: v }))}
                                                type="number"
                                                placeholder="13.0827"
                                                icon={<Navigation size={12} />}
                                            />
                                            <Field
                                                label="Longitude"
                                                value={form.longitude}
                                                onChange={(v) => setForm((f) => ({ ...f, longitude: v }))}
                                                type="number"
                                                placeholder="80.2707"
                                                icon={<Navigation size={12} className="rotate-90" />}
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleUseCurrentLocation}
                                            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-dashed border-blue-300 text-xs font-semibold text-blue-500 hover:bg-blue-50 transition-colors"
                                        >
                                            <Crosshair size={13} /> Use my current location
                                        </button>

                                        <Field
                                            label="Radius (metres)"
                                            value={form.radius}
                                            onChange={(v) => setForm((f) => ({ ...f, radius: v }))}
                                            type="number"
                                            placeholder="100"
                                            icon={<Ruler size={13} />}
                                            suffix="m"
                                        />

                                        <div className="flex gap-2 flex-wrap">
                                            {[50, 100, 200, 500].map((r) => (
                                                <button
                                                    key={r}
                                                    type="button"
                                                    onClick={() => setForm((f) => ({ ...f, radius: String(r) }))}
                                                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${form.radius === String(r)
                                                            ? "bg-blue-600 border-blue-600 text-white shadow-sm shadow-blue-200"
                                                            : "border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600 bg-white"
                                                        }`}
                                                >
                                                    {r}m
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {error && (
                                        <div className="mt-4 px-3.5 py-2.5 bg-red-50 border border-red-100 rounded-xl text-xs font-medium text-red-500">
                                            {error}
                                        </div>
                                    )}

                                    <div className="mt-5 flex gap-2">
                                        <button
                                            type="button"
                                            onClick={handleCancel}
                                            disabled={saving}
                                            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-600 font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
                                        >
                                            <X size={13} /> Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleSave}
                                            disabled={saving}
                                            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60 shadow-sm shadow-blue-200"
                                        >
                                            {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                                            {saving ? "Saving…" : "Save Location"}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {location && !isFormMode && (
                    <p className="text-[11px] text-center text-slate-300 tracking-wide">
                        Only one office location is supported · Use{" "}
                        <span className="font-semibold">Edit Location</span> to make changes
                    </p>
                )}
            </div>
        </div>
    );
}
