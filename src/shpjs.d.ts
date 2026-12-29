declare module 'shpjs' {
  type Parts = { shp: ArrayBuffer; dbf?: ArrayBuffer; prj?: string; cpg?: string };
  const shp: (input: ArrayBuffer | string | Parts) => Promise<unknown>;
  export default shp;
}
