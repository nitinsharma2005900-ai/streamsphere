'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { MEDIA_OPS_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function MediaOpsUploadPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [uploadContentId, setUploadContentId] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  const allowed = Boolean(user && ['media_ops', 'admin'].includes(user.role));

  const { data: contentList } = useQuery({
    queryKey: ['media-ops-content'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; title: string }> }>('/admin/content'),
  });

  const { data: assetsData } = useQuery({
    queryKey: ['media-ops-assets'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          content_title: string;
          original_filename: string;
          video_codec: string;
          width: number;
          height: number;
          rendition_count: number;
          thumbnail_key: string | null;
          status: string;
        }>;
      }>('/admin/assets'),
  });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadContentId || !uploadFile) return;
    setUploadMsg('Uploading and dispatching FFmpeg pipeline...');
    const fd = new FormData();
    fd.append('contentId', uploadContentId);
    fd.append('file', uploadFile);
    fd.append('simulateFailure', String(simulateFailure));
    try {
      await apiFetch('/admin/media/upload', { method: 'POST', body: fd });
      setUploadMsg(simulateFailure ? 'Simulated failure job queued for recovery testing.' : 'Upload & transcode job queued!');
      setUploadFile(null);
      queryClient.invalidateQueries({ queryKey: ['media-ops-assets'] });
      queryClient.invalidateQueries({ queryKey: ['media-ops-jobs'] });
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  return (
    <RoleDashboardShell
      title="Media Upload & Asset Management"
      subtitle="Ingest source video files, generate thumbnails, and inspect transcoded renditions."
      badgeLabel="Media Operations"
      allowedRoles={['media_ops', 'admin']}
      navItems={MEDIA_OPS_NAV}
    >
      <div className="space-y-8">
        <form onSubmit={handleUpload} className="rounded-xl border border-white/10 bg-charcoal-900/90 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Ingest Video Asset & Trigger FFmpeg Pipeline</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <select required value={uploadContentId} onChange={(e) => setUploadContentId(e.target.value)} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl">
              <option value="">Select Target Content Title</option>
              {(contentList?.data || []).map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <input type="file" accept="video/*" required onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-stone-300" />
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-stone-400">
            <input type="checkbox" checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} />
            Simulate transcode worker failure (for dead-letter recovery testing)
          </label>
          <button type="submit" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-crimson-500">
            <Upload className="h-4 w-4" /> Upload & Process Video
          </button>
          {uploadMsg && <p className="mt-3 text-xs text-amber-300">{uploadMsg}</p>}
        </form>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Media Assets & Thumbnails ({assetsData?.data.length || 0})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-stone-400">
                <tr>
                  <th className="py-2">Content</th>
                  <th>Filename</th>
                  <th>Codec / Resolution</th>
                  <th>Renditions</th>
                  <th>Thumbnail Key</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(assetsData?.data || []).map((a) => (
                  <tr key={a.id} className="text-stone-200">
                    <td className="py-2.5 font-medium text-pearl">{a.content_title}</td>
                    <td className="text-xs text-stone-400">{a.original_filename}</td>
                    <td className="text-xs">{a.video_codec || 'h264'} • {a.width || 1920}x{a.height || 1080}</td>
                    <td className="text-xs">{a.rendition_count}</td>
                    <td className="font-mono text-xs text-stone-400">{a.thumbnail_key || 'auto-poster'}</td>
                    <td><span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
