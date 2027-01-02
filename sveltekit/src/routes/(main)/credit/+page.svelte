<script>
	import { fmtDate } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
</script>

<svelte:head><title>信用中心 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">CREDIT & RISK</div>
			<h1>信用中心</h1>
			<p>企业档案、商会与协会记录、平台核验信息和风险公示集中展示。平台核验不等于质量担保，交易前仍建议现场看货并核对资料。</p>
		</div>
	</div>

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{data.companies.length}</span><span class="label">已建立信用档案企业</span></div>
		<div class="stat-box"><span class="value">{data.chamberRecords.length}</span><span class="label">商会 / 协会记录</span></div>
		<div class="stat-box"><span class="value">{data.blacklist.length}</span><span class="label">黑名单公示</span></div>
		<div class="stat-box"><span class="value">A—C</span><span class="label">信用等级区间</span></div>
	</div>

	<div class="section-title"><h2>企业信用档案</h2><span class="tag">{data.companies.length} 家</span></div>
	<div class="card-grid">
		{#each data.companies as company}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag green">已核验</span>
					<span class="tag">{company.city}</span>
					<span class="tag orange">信用分 {company.creditScore ?? '—'}</span>
				</div>
				<h3 style="margin-top:12px">{company.name}</h3>
				<p>{company.type || '建材企业'} · {company.address || '地址待补充'}</p>
				<div class="tag-row" style="margin:10px 0">
					{#each company.certificates || [] as cert}<span class="tag gray">{cert}</span>{/each}
				</div>
				<div class="meta">
					<span>统一社会信用代码 <strong>{company.licenseNo || company.creditNo || '—'}</strong></span>
				</div>
				<div class="card-foot">
					<span>{company.certificates?.length || 0} 项资质</span>
					<span>信用等级 {company.creditGrade || (company.creditScore >= 85 ? 'A' : company.creditScore >= 75 ? 'B' : 'C')}</span>
				</div>
			</article>
		{:else}
			<div class="empty" style="grid-column:1/-1">暂无企业信用档案。</div>
		{/each}
	</div>

	<div class="section-title"><h2>商会 / 协会记录</h2><span class="tag">{data.chamberRecords.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>企业</th><th>类型</th><th>内容</th><th>来源</th><th>日期</th><th>状态</th></tr></thead>
			<tbody>
				{#each data.chamberRecords as record}
					<tr>
						<td><strong>{record.companyName}</strong><br /><span class="tag gray">{record.companyCity}</span></td>
						<td><span class="tag {record.type === 'warning' ? 'orange' : 'green'}">{record.type === 'warning' ? '通报' : '荣誉'}</span></td>
						<td>{record.title}<br /><small>{record.summary || ''}</small></td>
						<td>{record.source || '—'}</td>
						<td>{fmtDate(record.date)}</td>
						<td>{record.status || '已公示'}</td>
					</tr>
				{:else}
					<tr><td colspan="6">暂无记录。</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>黑名单公示</h2><span class="tag red">{data.blacklist.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>企业</th><th>地区</th><th>违规类型</th><th>核验依据</th><th>公示日期</th><th>状态</th></tr></thead>
			<tbody>
				{#each data.blacklist as item}
					<tr>
						<td><strong>{item.companyName}</strong></td>
						<td>{item.province} · {item.city}</td>
						<td>{item.type}</td>
						<td>{item.basis}</td>
						<td>{fmtDate(item.publishedAt)}</td>
						<td><span class="tag red">{item.status}</span></td>
					</tr>
				{:else}
					<tr><td colspan="6">暂无黑名单记录。</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
