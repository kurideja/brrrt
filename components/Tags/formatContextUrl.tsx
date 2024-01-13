import React from 'react';

import type { IContextUrl } from './state';

export const formatContextUrl = (url: IContextUrl, withStyles = true) => {
  if (!withStyles) {
    return (
      <React.Fragment key={url.uuid}>
        {url.host}
        {url.port && ':'}
        {url.port}
        {url.pathname !== '/' && url.pathname}
      </React.Fragment>
    );
  }
  return (
    <React.Fragment key={url.uuid}>
      {url.host ? url.host : <span className="text-muted-foreground">host</span>}
      {Boolean(url.port) && `:${url.port}`}
      {Boolean(url.pathname && url.pathname !== '/') ? (
        url.pathname
      ) : (
        <span className="text-muted-foreground">/pathname</span>
      )}
    </React.Fragment>
  );
};
