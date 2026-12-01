import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { BUENAVENTURA_CENTER, MAPBOX_TOKEN } from '../config/env';

let Mapbox = null;
try {
  Mapbox = require('@rnmapbox/maps').default;
  if (MAPBOX_TOKEN) {
    Mapbox.setAccessToken(MAPBOX_TOKEN);
  }
} catch (_) {
  Mapbox = null;
}

export function MapboxCanvas({
  points = [],
  selectedPoint,
  onSelectPoint,
  liveLocation,
}) {
  if (Mapbox && MAPBOX_TOKEN) {
    return (
      <View className="flex-1">
        <Mapbox.MapView style={{ flex: 1 }} styleURL={Mapbox.StyleURL.Street}>
          <Mapbox.Camera zoomLevel={13.5} centerCoordinate={BUENAVENTURA_CENTER} />
          {points.map((pt) => (
            <Mapbox.PointAnnotation
              key={pt.id}
              id={pt.id}
              coordinate={[pt.lng, pt.lat]}
              onSelected={() => onSelectPoint && onSelectPoint(pt)}
            >
              <View className="w-5 h-5 rounded-full bg-brand-primary border-2 border-white" />
            </Mapbox.PointAnnotation>
          ))}
          {liveLocation && (
            <Mapbox.PointAnnotation
              id="collector-live"
              coordinate={[liveLocation.lng, liveLocation.lat]}
            >
              <View className="w-6 h-6 rounded-full bg-amber-500 border-2 border-white" />
            </Mapbox.PointAnnotation>
          )}
        </Mapbox.MapView>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#DCE8DF] p-4 justify-between relative overflow-hidden">
      <View className="absolute top-10 left-6 w-24 h-24 rounded-lg bg-[#C9DEC9]" />
      <View className="absolute top-28 right-8 w-28 h-20 rounded-lg bg-[#C9DEC9]" />
      <View className="absolute bottom-24 left-12 w-32 h-24 rounded-lg bg-[#C9DEC9]" />

      <View className="flex-row flex-wrap gap-3 z-10">
        {points.map((pt) => {
          const isSelected = selectedPoint?.id === pt.id;
          return (
            <TouchableOpacity
              key={pt.id}
              onPress={() => onSelectPoint && onSelectPoint(pt)}
              className={`px-3 py-2 rounded-full flex-row items-center border ${
                isSelected
                  ? 'bg-brand-primary border-brand-dark'
                  : 'bg-white border-brand-primary/30'
              }`}
            >
              <View
                className={`w-2.5 h-2.5 rounded-full mr-2 ${
                  isSelected ? 'bg-brand-lime' : 'bg-brand-primary'
                }`}
              />
              <Text
                className={`text-xs font-semibold ${
                  isSelected ? 'text-white' : 'text-slate-800'
                }`}
              >
                {pt.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {liveLocation && (
        <View className="self-start bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-full z-10">
          <Text className="text-xs font-semibold text-amber-900">
            Recolector en vivo: {liveLocation.lat.toFixed(4)}, {liveLocation.lng.toFixed(4)}
          </Text>
        </View>
      )}
    </View>
  );
}