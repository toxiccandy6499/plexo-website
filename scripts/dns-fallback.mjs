/*
 * Local use only (dev server + scripts). Some home routers (e.g. Jio's) refuse DNS lookups for
 * Neon's database addresses. When the normal lookup fails, ask Cloudflare / Google DNS instead.
 * Vercel's servers don't need this, so it is never part of the live site.
 */
import dns from 'node:dns';

const original = dns.lookup;
const resolver = new dns.Resolver();
resolver.setServers(['1.1.1.1', '8.8.8.8']);

if (!dns.lookup.__plexoFallback) {
  const patched = function lookup(hostname, options, callback) {
    if (typeof options === 'function') { callback = options; options = {}; }
    if (typeof options === 'number') options = { family: options };
    const opts = options || {};
    original.call(dns, hostname, opts, (err, address, family) => {
      if (!err) return callback(err, address, family);
      resolver.resolve4(hostname, (err4, v4 = []) => {
        if (!err4 && v4.length) {
          return opts.all ? callback(null, v4.map((a) => ({ address: a, family: 4 }))) : callback(null, v4[0], 4);
        }
        callback(err);
      });
    });
  };
  patched.__plexoFallback = true;
  dns.lookup = patched;
}
