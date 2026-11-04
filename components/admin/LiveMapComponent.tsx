"use client"

import { useEffect, useState, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
    Maximize2, 
    Minimize2, 
    Search, 
    Filter, 
    Eye, 
    EyeOff, 
    Crosshair, 
    Store, 
    Users, 
    Radio,
    Layers,
    MapPin,
    RotateCcw
} from 'lucide-react';

// Custom icons using public CDN to avoid Next.js static serving issues
const createIcon = (color: string) => {
    return new L.Icon({
        iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
    });
};

const retailerIcon = createIcon('green');
const customerIcon = createIcon('blue');

// Helper to pan/zoom map programmatically
function MapController({ center, zoom }: { center: [number, number] | null; zoom: number | null }) {
    const map = useMap();
    useEffect(() => {
        if (center && zoom) {
            map.flyTo(center, zoom, { duration: 1.2 });
        }
    }, [center, zoom, map]);
    return null;
}

export default function LiveMapComponent({ retailers, customers }: { retailers: any[]; customers: any[] }) {
    const defaultCenter: [number, number] = [20.5937, 78.9629]; // Center of India
    const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
    const [mapZoom, setMapZoom] = useState<number | null>(null);

    // Filters and Display States
    const [searchQuery, setSearchQuery] = useState('');
    const [showRetailers, setShowRetailers] = useState(true);
    const [showCustomers, setShowCustomers] = useState(true);
    const [showRadiusCircles, setShowRadiusCircles] = useState(true);
    const [selectedCity, setSelectedCity] = useState<string>('all');
    const [isFullscreen, setIsFullscreen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Extract unique cities
    const cities = useMemo(() => {
        const citySet = new Set<string>();
        retailers.forEach(r => {
            const city = r.businessDetails?.location?.city;
            if (city) citySet.add(city.trim());
        });
        customers.forEach(c => {
            const addr = c.addresses?.find((a: any) => a.isDefault) || c.addresses?.[0];
            if (addr?.city) citySet.add(addr.city.trim());
        });
        return Array.from(citySet).sort();
    }, [retailers, customers]);

    // Filtered retailers
    const filteredRetailers = useMemo(() => {
        if (!showRetailers) return [];
        return retailers.filter(r => {
            const storeName = (r.businessDetails?.storeDisplayName || r.businessDetails?.businessName || r.name || '').toLowerCase();
            const phone = (r.phone || r.businessDetails?.phone || '').toLowerCase();
            const city = (r.businessDetails?.location?.city || '').toLowerCase();
            
            const matchesSearch = storeName.includes(searchQuery.toLowerCase()) || 
                                  phone.includes(searchQuery.toLowerCase()) || 
                                  city.includes(searchQuery.toLowerCase());
            
            const matchesCity = selectedCity === 'all' || city === selectedCity.toLowerCase();
            return matchesSearch && matchesCity;
        });
    }, [retailers, showRetailers, searchQuery, selectedCity]);

    // Filtered customers
    const filteredCustomers = useMemo(() => {
        if (!showCustomers) return [];
        return customers.filter(c => {
            const name = (c.fullName || c.name || '').toLowerCase();
            const email = (c.email || '').toLowerCase();
            const phone = (c.phoneNumber || c.phone || '').toLowerCase();
            const addr = c.addresses?.find((a: any) => a.isDefault) || c.addresses?.[0];
            const city = (addr?.city || '').toLowerCase();

            const matchesSearch = name.includes(searchQuery.toLowerCase()) ||
                                  email.includes(searchQuery.toLowerCase()) ||
                                  phone.includes(searchQuery.toLowerCase()) ||
                                  city.includes(searchQuery.toLowerCase());

            const matchesCity = selectedCity === 'all' || city === selectedCity.toLowerCase();
            return matchesSearch && matchesCity;
        });
    }, [customers, showCustomers, searchQuery, selectedCity]);

    // Toggle Fullscreen
    const toggleFullscreen = () => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
        } else {
            document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
        }
    };

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    // Quick jump to store or city
    const jumpTo = (lat: number, lng: number, zoom = 14) => {
        setMapCenter([lat, lng]);
        setMapZoom(zoom);
    };

    const resetView = () => {
        setMapCenter(defaultCenter);
        setMapZoom(5);
        setSearchQuery('');
        setSelectedCity('all');
        setShowRetailers(true);
        setShowCustomers(true);
        setShowRadiusCircles(true);
    };

    return (
        <div 
            ref={containerRef} 
            className={`w-full rounded-2xl overflow-hidden border border-border-custom shadow-md bg-white flex flex-col relative transition-all duration-300 ${
                isFullscreen ? 'fixed inset-0 z-[9999] h-screen w-screen rounded-none' : 'h-[760px]'
            }`}
        >
            {/* Top Toolbar: Search & Action Filters */}
            <div className="bg-white/95 backdrop-blur-md border-b border-border-custom px-4 py-3 flex flex-wrap items-center justify-between gap-3 z-10">
                {/* Search Bar */}
                <div className="relative min-w-[240px] flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input
                        type="text"
                        placeholder="Search shop, customer, phone, city..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                    />
                    {searchQuery && (
                        <button 
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 bg-gray-200 rounded-full w-4 h-4 flex items-center justify-center"
                        >
                            ✕
                        </button>
                    )}
                </div>

                {/* Filter Controls */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* City Selector */}
                    <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-gray-700">
                        <MapPin size={13} className="text-primary" />
                        <select
                            value={selectedCity}
                            onChange={(e) => setSelectedCity(e.target.value)}
                            className="bg-transparent border-none text-xs font-semibold focus:outline-none cursor-pointer"
                        >
                            <option value="all">All Cities ({cities.length})</option>
                            {cities.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>

                    {/* Toggle Retailers */}
                    <button
                        onClick={() => setShowRetailers(!showRetailers)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                            showRetailers 
                                ? 'bg-green-50 border-green-300 text-green-700 shadow-sm' 
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                        title="Toggle Retailer Shops visibility"
                    >
                        <Store size={14} className={showRetailers ? 'text-green-600' : 'text-gray-400'} />
                        Shops ({filteredRetailers.length})
                    </button>

                    {/* Toggle Customers */}
                    <button
                        onClick={() => setShowCustomers(!showCustomers)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                            showCustomers 
                                ? 'bg-blue-50 border-blue-300 text-blue-700 shadow-sm' 
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                        title="Toggle Customers visibility"
                    >
                        <Users size={14} className={showCustomers ? 'text-blue-600' : 'text-gray-400'} />
                        Users ({filteredCustomers.length})
                    </button>

                    {/* Toggle Delivery Radius Circles */}
                    <button
                        onClick={() => setShowRadiusCircles(!showRadiusCircles)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                            showRadiusCircles 
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-sm' 
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                        title="Toggle Delivery Coverage Circles"
                    >
                        <Radio size={14} className={showRadiusCircles ? 'text-emerald-600' : 'text-gray-400'} />
                        Radius
                    </button>

                    {/* Reset Zoom/View */}
                    <button
                        onClick={resetView}
                        className="p-1.5 text-gray-600 hover:text-gray-900 bg-gray-50 border border-gray-200 rounded-xl transition hover:bg-gray-100"
                        title="Reset View to All India"
                    >
                        <RotateCcw size={16} />
                    </button>

                    {/* Fullscreen Button */}
                    <button
                        onClick={toggleFullscreen}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-white hover:bg-primary/90 transition shadow-sm"
                        title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    >
                        {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                        {isFullscreen ? 'Exit' : 'Full Screen'}
                    </button>
                </div>
            </div>

            {/* Main Interactive Map */}
            <div className="flex-1 w-full relative z-0">
                <MapContainer center={defaultCenter} zoom={5} style={{ height: '100%', width: '100%', zIndex: 0 }}>
                    <MapController center={mapCenter} zoom={mapZoom} />
                    <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    />
                    
                    {/* Retailers */}
                    {filteredRetailers.map((r, idx) => {
                        const lat = r.businessDetails?.location?.latitude;
                        const lng = r.businessDetails?.location?.longitude;
                        const radius = r.businessDetails?.location?.deliveryRadius || 10;
                        const storeName = r.businessDetails?.storeDisplayName || r.businessDetails?.businessName || r.name || 'Store';
                        const city = r.businessDetails?.location?.city || '';
                        const phone = r.phone || r.businessDetails?.phone || r.whatsappNumber || 'N/A';
                        
                        if (!lat || !lng) return null;
                        
                        return (
                            <div key={`ret-wrapper-${r._id || idx}`}>
                                <Marker position={[lat, lng]} icon={retailerIcon}>
                                    <Popup>
                                        <div className="p-1 min-w-[190px]">
                                            <div className="flex items-center gap-1.5 mb-1.5">
                                                <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse inline-block" />
                                                <strong className="text-sm font-bold text-gray-900 leading-tight">{storeName}</strong>
                                            </div>
                                            <div className="space-y-1 text-xs text-gray-600 border-t border-gray-100 pt-1.5">
                                                <p><span className="font-semibold text-gray-700">Role:</span> Active Retailer Shop</p>
                                                <p><span className="font-semibold text-gray-700">Coverage:</span> {radius} km Radius</p>
                                                {city && <p><span className="font-semibold text-gray-700">City:</span> {city}</p>}
                                                <p><span className="font-semibold text-gray-700">Phone:</span> {phone}</p>
                                            </div>
                                        </div>
                                    </Popup>
                                </Marker>
                                {showRadiusCircles && (
                                    <Circle 
                                        center={[lat, lng]} 
                                        pathOptions={{ fillColor: '#22c55e', color: '#16a34a', fillOpacity: 0.18, weight: 1.5 }} 
                                        radius={radius * 1000} 
                                    />
                                )}
                            </div>
                        );
                    })}

                    {/* Customers */}
                    {filteredCustomers.map((c, idx) => {
                        const defaultAddress = c.addresses?.find((a: any) => a.isDefault) || c.addresses?.[0];
                        const lat = defaultAddress?.latitude;
                        const lng = defaultAddress?.longitude;
                        const customerName = c.fullName || c.name || 'Customer';
                        const city = defaultAddress?.city || defaultAddress?.state || '';
                        const phone = c.phoneNumber || c.phone || 'N/A';
                        
                        if (!lat || !lng) return null;
                        
                        return (
                            <Marker key={`cust-${c._id || idx}`} position={[lat, lng]} icon={customerIcon}>
                                <Popup>
                                    <div className="p-1 min-w-[180px]">
                                        <div className="flex items-center gap-1.5 mb-1.5">
                                            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                                            <strong className="text-sm font-bold text-gray-900">{customerName}</strong>
                                        </div>
                                        <div className="space-y-1 text-xs text-gray-600 border-t border-gray-100 pt-1.5">
                                            <p><span className="font-semibold text-gray-700">Role:</span> Registered App Customer</p>
                                            {city && <p><span className="font-semibold text-gray-700">Location:</span> {city}</p>}
                                            {c.email && <p><span className="font-semibold text-gray-700">Email:</span> {c.email}</p>}
                                            <p><span className="font-semibold text-gray-700">Phone:</span> {phone}</p>
                                        </div>
                                    </div>
                                </Popup>
                            </Marker>
                        );
                    })}
                </MapContainer>

                {/* Floating Quick Store Switcher pill (Bottom Left) */}
                <div className="absolute bottom-4 left-4 z-[400] bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-border-custom p-2 max-w-xs hidden sm:block">
                    <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2 py-1 flex items-center justify-between">
                        <span>Quick Store Focus</span>
                        <span className="text-primary">{filteredRetailers.length} active</span>
                    </p>
                    <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-1 mt-1 text-xs">
                        {filteredRetailers.map(r => {
                            const name = r.businessDetails?.storeDisplayName || r.businessDetails?.businessName || r.name;
                            const lat = r.businessDetails?.location?.latitude;
                            const lng = r.businessDetails?.location?.longitude;
                            if (!lat || !lng) return null;
                            return (
                                <button
                                    key={r._id}
                                    onClick={() => jumpTo(lat, lng, 13)}
                                    className="flex items-center justify-between text-left px-2 py-1.5 rounded-lg hover:bg-gray-100 font-medium text-gray-800 transition group"
                                >
                                    <span className="truncate max-w-[170px]">{name}</span>
                                    <Crosshair size={13} className="text-gray-400 group-hover:text-primary transition shrink-0 ml-1" />
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Map Legend Overlay (Bottom Right) */}
                <div className="absolute bottom-4 right-4 z-[400] bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-border-custom px-3 py-2 text-xs text-gray-700 flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-full bg-green-500 border border-green-700" />
                        <span className="font-semibold">Retailer ({filteredRetailers.length})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-full bg-blue-500 border border-blue-700" />
                        <span className="font-semibold">Customer ({filteredCustomers.length})</span>
                    </div>
                    {showRadiusCircles && (
                        <div className="flex items-center gap-1.5 text-gray-500">
                            <span className="w-3 h-3 rounded-full border border-green-600 bg-green-100" />
                            <span>10km Radius</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
