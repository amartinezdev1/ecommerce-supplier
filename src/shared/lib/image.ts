/** Dirección de una foto de la tienda: subida (/media), enlace HTTPS o clave de /images/rpm. */
export const imageSrc = (key: string) => (/^(\/|https:\/\/)/.test(key) ? key : `/images/rpm/${key}.webp`);
