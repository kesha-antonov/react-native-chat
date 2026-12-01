export interface ImageSize {
  width: number
  height: number
}

/** How many photo sizes are kept; past it the least recently viewed one is dropped. */
export const IMAGE_SIZE_CACHE_LIMIT = 96

// A photo's size is kept after it is read: paging back to it must not wait on another round
// trip before it can lay out. A `Map` iterates in insertion order, so the first key is the one
// used longest ago as long as every use re-inserts its entry.
const sizes = new Map<string, ImageSize>()

export const getImageSize = (uri: string) => sizes.get(uri)

/** Stores a size, or marks a stored one as just used, and drops what no longer fits. */
export function rememberImageSize (uri: string, size: ImageSize) {
  sizes.delete(uri)
  sizes.set(uri, size)
  while (sizes.size > IMAGE_SIZE_CACHE_LIMIT) {
    const oldest = sizes.keys().next().value
    if (oldest === undefined)
      break
    sizes.delete(oldest)
  }
}

export const clearImageSizes = () => sizes.clear()
