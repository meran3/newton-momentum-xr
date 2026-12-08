const h = { get: (t, p) => (p === 'then' ? undefined : U()), apply: () => U(), construct: () => U() };
function U() { return new Proxy(function () {}, h); }
export const GLTFLoader = U(), OrbitControls = U(), VRButton = U(), XRControllerModelFactory = U(), RoomEnvironment = U(), mergeGeometries = U(), clone = U();
