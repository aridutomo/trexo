/**
 * Environment aplikasi, ditetapkan saat BUILD lewat build-arg NEXT_PUBLIC_APP_ENV
 * (lihat frontend/Dockerfile & docker-compose.stg.yml). Image staging dan production
 * di-build terpisah, jadi nilai ini ikut ter-inline ke bundle masing-masing.
 *
 * Tidak di-set (production / dev biasa) -> "production" -> tanpa banner.
 */
export const APP_ENV = (process.env.NEXT_PUBLIC_APP_ENV || "production").toLowerCase();

export const IS_STAGING = APP_ENV === "staging";

/** Tinggi banner environment (px). 0 bila tidak ada banner. */
export const ENV_BANNER_HEIGHT = IS_STAGING ? 28 : 0;
