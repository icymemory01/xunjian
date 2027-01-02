<script>
	import { fmtDate } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const preview = $derived(form?.preview || null);
</script>

<svelte:head><title>商会公告导入 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">CHAMBER IMPORT</div>
			<h1>商会 / 协会公告导入</h1>
			<p>抓取公开公告页面的标题、来源、日期和正文摘要，人工核对后写入企业信用档案。</p>
		</div>
		<a class="btn btn-ghost btn-md" href="/workbench">返回工作台</a>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<div class="form-card" style="margin-bottom:14px">
		<h2 style="margin:0 0 8px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">抓取公告原文</h2>
		<form method="POST" action="?/fetch" class="form-grid" style="grid-template-columns:1fr auto;align-items:end">
			<label class="form-field"><span>公告原文链接</span><input name="url" value={form?.url || ''} placeholder="https://..." required /></label>
			<button class="btn btn-primary btn-sm" type="submit" style="height:38px">抓取并解析</button>
		</form>
		<p style="margin:10px 0 0;color:var(--muted);font-size:11px">只支持公开 HTML 页面；内网、本机地址和非 HTML 文件会被拒绝。抓取结果仅作为草稿，需要运营核对。</p>
	</div>

	{#if preview}
		<div class="form-card" style="margin-bottom:14px">
			<h2 style="margin:0 0 8px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">解析结果 · 人工确认</h2>
			<form method="POST" action="?/save" class="form-grid">
				<label class="form-field"><span>写入企业</span><select name="companyId" required><option value="">请选择企业</option>{#each data.companies as company}<option value={company.id}>{company.name} · {company.city || ''}</option>{/each}</select></label>
				<label class="form-field"><span>记录类型</span><select name="type"><option value="honor">荣誉 / 表彰</option><option value="warning">通报 / 风险</option></select></label>
				<label class="form-field span-2"><span>公告标题</span><input name="title" value={preview.title || ''} required /></label>
				<label class="form-field"><span>发布单位</span><input name="publisher" value={preview.publisher || ''} /></label>
				<label class="form-field"><span>发布日期</span><input name="date" type="date" value={preview.date || ''} /></label>
				<label class="form-field span-2"><span>原文链接</span><input name="sourceUrl" value={preview.finalUrl || form?.url || ''} /></label>
				<label class="form-field span-2"><span>正文摘要</span><textarea name="summary" rows="4">{preview.excerpt || ''}</textarea></label>
				<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">写入信用档案</button></div>
			</form>
		</div>
	{/if}

	<div class="section-title"><h2>已导入的商会记录</h2><span class="tag">{data.records.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>企业</th><th>类型</th><th>标题</th><th>来源</th><th>日期</th><th>状态</th></tr></thead>
			<tbody>
				{#each data.records as record}
					<tr>
						<td><strong>{record.companyName}</strong><br /><small>{record.companyCity || ''}</small></td>
						<td><span class="tag {record.type === 'warning' ? 'orange' : 'green'}">{record.type === 'warning' ? '通报' : '荣誉'}</span></td>
						<td>{record.title}{#if record.sourceUrl}<br /><a href={record.sourceUrl} target="_blank" rel="noopener">原文链接 ↗</a>{/if}</td>
						<td>{record.source || '—'}</td>
						<td>{fmtDate(record.date)}</td>
						<td>{record.status || '已公示'}</td>
					</tr>
				{:else}<tr><td colspan="6">暂无商会记录。</td></tr>{/each}
			</tbody>
		</table>
	</div>
</div>
