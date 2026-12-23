import React from 'react';
import { api } from '../../lib/api';
import { displayName } from '../../lib/status';
import { bindingOf } from '../../lib/binding';

const HEIGHT = 476;

/** Ảnh bìa dán trên trang giấy; sách không có bìa thì hiện bìa vải như trên kệ. */
export function BookCover({ job }) {
  const name = displayName(job);
  const binding = bindingOf(job);
  return (
    <div
      className={`book-plate ${job.cover_ratio ? '' : `cloth ${binding.className}`}`}
      style={{ ...binding.vars, aspectRatio: String(job.cover_ratio || 0.68), '--plate': `${HEIGHT}px` }}
    >
      {job.cover_ratio
        ? <img src={api.getCoverUrl(job.id)} alt={`Bìa ${name}`} />
        : <span className="plain-cover"><strong>{name}</strong>{job.author && <span>{job.author}</span>}</span>}
    </div>
  );
}
