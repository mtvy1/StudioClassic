(() => {
  const FLAGS = new Set(['WebFEAllStudioByChannel__enable_analytics_hub_web', 'WebFEAllStudioByChannel__enable_analytics_hub_tabs_web', 'WebFEAllStudioByChannel__enable_content_hub_web', 'WebFEAllStudioByGaia__enable_analytics_hub_hats_survey', 'WebFEAllStudioByChannel__enable_artist_analytics_hub_web', 'enable_web_content_hub_page_navigation_chips']);

  const flip = (o) => {
    if (o && typeof o === 'object') {
      for (const k in o) {
        if (FLAGS.has(k) && o[k] === true) {
          o[k] = false;
        } else flip(o[k]);
      }
    }
    return o;
  };

  const patchEligibility = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.analyticsHubEligible?.status === 'CREATOR_FEATURE_STATUS_ENABLED') {
      o.analyticsHubEligible.status = 'CREATOR_FEATURE_STATUS_DISABLED';
    }
    for (const k in o) patchEligibility(o[k]);
  };

  const wrapResolvers = (obj) => new Proxy(obj, {
    set(target, key, value) {
      if (value && typeof value.resolve === 'function') {
        const origResolve = value.resolve.bind(value);
        value.resolve = (data) => {
          if (data && typeof data === 'object') {
            flip(data);
            patchEligibility(data);
          }
          return origResolve(data);
        };
      }
      return Reflect.set(target, key, value);
    }
  });

  let _prefetch = wrapResolvers({});
  Object.defineProperty(window, 'chunkedPrefetchResolvers', {
    configurable: true,
    get() { return _prefetch; },
    set(v) { _prefetch = wrapResolvers(v || {}); }
  });

  const origParse = JSON.parse;
  JSON.parse = function(text, reviver) {
    const result = origParse.call(this, text, reviver);
    if (typeof text === 'string' && text.includes('analyticsHubEligible')) {
      flip(result);
      patchEligibility(result);
    }
    return result;
  };
  
  const origResponseJson = Response.prototype.json;
  Response.prototype.json = async function () {
    const result = await origResponseJson.call(this);
    if (result && typeof result === 'object') {
      patchEligibility(result);
      flip(result);
    }
    return result;
  };

  const wrapYtcfg = (cfg) => {
    cfg.__wrapped = true;

    if (typeof cfg.set === 'function') {
      const originalSet = cfg.set.bind(cfg);
      cfg.set = function (data) {
        flip(data);
        patchEligibility(data);
        return originalSet(data);
      };
    }
    return cfg;
  };

  let _ytcfg;
  Object.defineProperty(window, 'ytcfg', {
    configurable: true,
    get() { return _ytcfg; },
    set(v) { _ytcfg = wrapYtcfg(v); }
  });
})();