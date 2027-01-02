<script>
	import { fmtDate } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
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

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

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

	<div class="section-title"><h2>提交信用线索 / 更新档案</h2></div>
	{#if data.user}
		<div class="form-card">
			<form method="POST" action="?/submitCredit" class="form-grid">
				<label class="form-field span-2"><span>企业</span><select name="companyId" required>{#each data.companies as company}<option value={company.id}>{company.name} · {company.city}</option>{/each}</select></label>
				<label class="form-field"><span>线索用途</span><select name="kind"><option value="report">举报 / 风险线索</option><option value="update">更新信用档案</option></select></label>
				<label class="form-field"><span>类型</span><select name="type"><option value="提供虚假资质">提供虚假资质</option><option value="供货违约">供货违约</option><option value="拖欠款项">拖欠款项</option><option value="质量问题">质量问题</option><option value="资质更新">资质更新</option><option value="荣誉补充">荣誉补充</option><option value="信息更正">信息更正</option><option value="其他">其他</option></select></label>
				<label class="form-field span-2"><span>情况说明</span><textarea name="description" rows="3" placeholder="说明事件经过、时间、涉及材料和金额等" required></textarea></label>
				<label class="form-field span-2"><span>证据或来源说明</span><input name="evidence" placeholder="公告链接、材料名称或可核验说明" /></label>
				<label class="form-field"><span>联系人（可选）</span><input name="contact" value={data.user.name || ''} /></label>
				<label class="form-field"><span>手机号（可选）</span><input name="phone" value={data.user.phone || ''} /></label>
				<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">提交平台核验</button></div>
			</form>
		</div>
		{#if data.mySubmissions?.length}
			<div class="section-title"><h2>我的提交</h2><span class="tag">{data.mySubmissions.length} 条</span></div>
			<div class="table-card"><table><thead><tr><th>企业</th><th>用途</th><th>类型</th><th>说明</th><th>状态</th><th>时间</th></tr></thead><tbody>{#each data.mySubmissions as item}<tr><td>{item.companyId}</td><td>{item.kind === 'update' ? '更新档案' : '风险线索'}</td><td>{item.type}</td><td>{item.description}</td><td><span class="tag {item.status === '已核验' ? 'green' : item.status === '已驳回' ? 'red' : 'orange'}">{item.status || '待核验'}</span></td><td>{fmtDate(item.createdAt)}</td></tr>{/each}</tbody></table></div>
		{/if}
	{:else}
		<div class="notice">登录后可提交信用线索或信用档案更新申请。</div>
	{/if}
</div>
