/**
 * Computes percentage overlap between a property's roommate tags and a tenant's lifestyle tags.
 */
export function computePropertyCompatibility(propertyTags = [], userTags = []) {
  if (!userTags.length || !propertyTags.length) return null;
  const matched = userTags.filter((tag) => propertyTags.includes(tag));
  return Math.round((matched.length / userTags.length) * 100);
}

/**
 * Computes roommate compatibility using Jaccard overlap over lifestyle tags
 * plus shared tag highlights so two profiles rank symmetrically.
 */
export function computeRoommateMatch(viewerTags = [], postTags = []) {
  if (!viewerTags.length || !postTags.length) {
    return { matchScore: null, sharedTags: [] };
  }
  const postSet = new Set(postTags);
  const viewerSet = new Set(viewerTags);
  const sharedTags = [...viewerSet].filter((t) => postSet.has(t));
  const unionSize = new Set([...viewerSet, ...postSet]).size;
  const matchScore = unionSize > 0 ? Math.round((sharedTags.length / unionSize) * 100) : null;
  return { matchScore, sharedTags };
}
