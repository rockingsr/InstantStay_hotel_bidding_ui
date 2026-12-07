declare module 'leaflet' {
  namespace L {
    export type Map = any;
    export type Circle = any;
    export type Marker = any;
    export type LayerGroup = any;
    export interface LeafletMouseEvent {
      latlng: { lat: number; lng: number };
    }
  }
  const L: any;
  export default L;
}
