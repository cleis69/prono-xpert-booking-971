import { calculer } from './moteur.js';
self.onmessage = ({ data }) => {
  const r = calculer(data, (nb) => self.postMessage({ progres: nb }));
  self.postMessage({ fini: r });
};
