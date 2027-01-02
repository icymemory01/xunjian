<script>
	import { fmtDate } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const statusLabel = {
		active: '进行中', exhausted: '已发完', responded: '已有响应', failed: '失败', stopped: '已停止'
	};
</script>

<svelte:head><title>短信通知供应商 · {data.project.name} · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">PROJECT SMS</div>
			<h1>短信通知供应商</h1>
			<p>{data.project.name} · {data.material.category} {data.material.spec}</p>
		</div>
		<a class="btn btn-ghost btn-md" href={'/projects/' + data.project.id}>返回项目</a>
	</div>

	{#if form?.error}<div class="flash error">{form.error}</div>{/if}
	{#if data.planError}<div class="notice">{data.planError}</div>{/if}

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{data.plan?.remaining ?? Math.max(0, (data.material.quantity || 0) - (data.material.locked || 0))}</span><span class="label">当前还差（{data.material.unit || '吨'}）</span></div>
		<div class="stat-box"><span class="value">{data.plan?.totalRounds ?? 0}</span><span class="label">计划轮次</span></div>
		<div class="stat-box"><span class="value">{data.dispatch?.currentRound ?? 0} / {data.dispatch?.totalRounds ?? 0}</span><span class="label">当前轮次</span></div>
		<div class="stat-box"><span class="value">{data.sms.mode === 'demo' ? '演示' : data.sms.mode}</span><span class="label">短信通道</span></div>
	</div>

	<div class="notice blue">短信只发给已核验、有已审核货源、有可联系手机号且符合当前采购通道的供应商；同一手机号只保留最合适的一条。项目方收到响应或停止后，后续轮次不再发送。</div>

	{#if data.plan}
		<div class="section-title"><h2>发送方案</h2><span class="tag">{data.plan.preference === 'complete' ? '完整供货优先' : '就近轮次'}</span></div>
		{#each data.plan.rounds as round}
			<div class="form-card" style="margin-bottom:14px">
				<h3 style="margin:0 0 8px;color:var(--ink)">第 {round.roundNumber} 轮 · {round.label}</h3>
				<div class="table-card"><table><thead><tr><th>供应商</th><th>联系人</th><th>规格</th><th>类型 / 质量</th><th>价格</th><th>可供</th><th>距离</th></tr></thead><tbody>{#each round.recipients as item}<tr><td><strong>{item.supplierName}</strong></td><td>{item.contactName}<br /><small>{item.maskedPhone}</small></td><td>{item.spec}</td><td>{item.listingType === 'urgent' ? '急售' : '常规'} · {item.qualityGrade}</td><td>¥{item.price}</td><td>{item.capacity}</td><td>{item.distance} km</td></tr>{/each}</tbody></table></div>
			</div>
		{/each}

		{#if !data.dispatch || data.dispatch.status !== 'active'}
			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">开始发送</h3>
				<div class="btn-row">
					<form method="POST" action="?/start"><input type="hidden" name="preference" value="complete" /><button class="btn btn-primary btn-sm" type="submit">完整供货优先发送</button></form>
					<form method="POST" action="?/start"><input type="hidden" name="preference" value="nearest" /><button class="btn btn-outline btn-sm" type="submit">按就近轮次发送</button></form>
				</div>
				<p style="margin:10px 0 0;color:var(--muted);font-size:11px">当前通道为 {data.sms.mode}；演示模式只记录发送状态，不会产生真实短信费用。</p>
			</div>
		{/if}
	{/if}

	{#if data.dispatch}
		<div class="section-title"><h2>最近一次通知</h2><span class="tag {data.dispatch.status === 'active' ? 'orange' : data.dispatch.status === 'responded' ? 'green' : 'gray'}">{statusLabel[data.dispatch.status] || data.dispatch.status}</span></div>
		<div class="form-card">
			<dl class="kv-list">
				<dt>通知编号</dt><dd>{data.dispatch.id}</dd>
				<dt>偏好</dt><dd>{data.dispatch.preference === 'complete' ? '完整供货优先' : '就近轮次'}</dd>
				<dt>当前轮次</dt><dd>{data.dispatch.currentRound} / {data.dispatch.totalRounds}</dd>
				<dt>下一轮时间</dt><dd>{data.dispatch.nextRoundAt ? fmtDate(new Date(data.dispatch.nextRoundAt)) : '—'}</dd>
				<dt>停止原因</dt><dd>{data.dispatch.stopReason || '—'}</dd>
			</dl>
			{#if data.dispatch.status === 'active'}
				<div class="btn-row" style="margin-top:10px">
					<form method="POST" action="?/next"><input type="hidden" name="id" value={data.dispatch.id} /><button class="btn btn-primary btn-sm" type="submit">立即发送下一轮</button></form>
					<form method="POST" action="?/stop"><input type="hidden" name="id" value={data.dispatch.id} /><button class="btn btn-outline btn-sm" type="submit">停止通知</button></form>
				</div>
			{/if}
			{#each data.dispatch.rounds as round}
				<div class="section-title" style="margin-top:16px"><h3 style="font-size:15px;margin:0">第 {round.roundNumber} 轮 · {round.label}</h3></div>
				<div class="table-card"><table><thead><tr><th>供应商</th><th>电话</th><th>价格</th><th>状态</th><th>发送时间</th><th>响应</th></tr></thead><tbody>{#each round.recipients as item}<tr><td>{item.supplierName}</td><td>{item.maskedPhone}</td><td>¥{item.price}</td><td><span class="tag {item.status === 'sent' ? 'green' : item.status === 'responded' ? 'green' : item.status === 'failed' ? 'red' : 'gray'}">{item.status === 'planned' ? '待发送' : item.status === 'sent' ? '已发送' : item.status === 'responded' ? '已响应' : item.status === 'failed' ? '发送失败' : item.status}</span>{#if item.error}<br /><small>{item.error}</small>{/if}</td><td>{item.sentAt ? fmtDate(item.sentAt) : '—'}</td><td>{item.respondedAt ? fmtDate(item.respondedAt) : '—'}</td></tr>{/each}</tbody></table></div>
			{/each}
		</div>
	{/if}
</div>
