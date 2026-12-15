const buckets = new Map();

// Small in-process limiter for the unauthenticated credential endpoints.
// Use req.ip (not X-Forwarded-For) unless Express is explicitly configured
// behind a trusted proxy.
export const authRateLimit = ({ windowMs = 15 * 60 * 1000, max = 20 } = {}) => (req, res, next) => {
  const now = Date.now();
  const key = `${req.ip}:${req.path}`;
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  res.setHeader("RateLimit-Limit", max);
  res.setHeader("RateLimit-Remaining", Math.max(0, max - bucket.count));
  res.setHeader("RateLimit-Reset", Math.ceil(bucket.resetAt / 1000));
  if (bucket.count > max) {
    res.setHeader("Retry-After", Math.ceil((bucket.resetAt - now) / 1000));
    return res.status(429).json({ message: "Too many attempts. Try again later." });
  }
  // Periodically discard expired buckets to keep memory bounded.
  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) if (value.resetAt <= now) buckets.delete(bucketKey);
  }
  next();
};
