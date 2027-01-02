<script>
	import { fmtDate } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const user = $derived(data.user);
	const overview = $derived(data.overview);
	const enterprise = $derived(overview?.enterprise || user.enterprise);
</script>

<svelte:head><title>企业后台 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">ENTERPRISE</div>
			<h1>{enterprise?.name || '企业后台'}</h1>
			<p>企业负责人共享项目、供应商、货源、报价和锁定记录；所有已生效负责人均可审批加入 / 退出与发送邀请。</p>
		</div>
		{#if user.role === 'enterprise' && enterprise?.status === 'active'}<span class="tag green">企业已生效</span>{/if}
	</div>

	{#if !overview}
		<div class="empty">当前账号没有企业身份。请先在个人中心创建企业或申请加入企业。</div>
	{:else if enterprise?.status !== 'active'}
		<div class="notice">企业当前状态：{enterprise?.status}。企业未生效前，工作区功能关闭；请等待平台审核 / 评级。</div>
	{:else}
		<div class="stat-grid">
			<div class="stat-box"><span class="value">{overview.members.length}</span><span class="label">企业负责人</span></div>
			<div class="stat-box"><span class="value">{overview.joinRequests.length}</span><span class="label">待审批加入</span></div>
			<div class="stat-box"><span class="value">{overview.invitations.length}</span><span class="label">待确认邀请</span></div>
			<div class="stat-box"><span class="value">{overview.exitRequests.length}</span><span class="label">待审批退出</span></div>
		</div>

		<div class="card-grid two">
			<div class="form-card">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">企业资料</h2>
				<dl class="kv-list">
					<dt>企业名称</dt><dd>{enterprise.name}</dd>
					<dt>信用代码</dt><dd>{enterprise.credit_code || '—'}</dd>
					<dt>城市</dt><dd>{enterprise.city || '—'}</dd>
					<dt>状态</dt><dd>{enterprise.status}</dd>
					<dt>信用等级</dt><dd>{enterprise.credit_grade || '待评级'}</dd>
					<dt>信用评分</dt><dd>{enterprise.credit_score ?? '—'}</dd>
					<dt>审核备注</dt><dd>{enterprise.review_note || '—'}</dd>
				</dl>
			</div>
			<div class="form-card">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">负责人</h2>
				{#each overview.members as member}
					<div class="material-item" style="margin-bottom:8px">
						<div><strong>{member.name || member.contact}</strong><small>{member.phone || member.account || ''} · {member.enterprise_role === 'primary' ? '第一负责人' : '企业负责人'}</small></div>
						<span class="tag {member.enterprise_role === 'primary' ? 'orange' : 'gray'}">{member.enterprise_role === 'primary' ? '第一负责人' : '负责人'}</span>
					</div>
				{/each}
			</div>
		</div>

		<div class="section-title"><h2>待处理事项</h2></div>
		<div class="card-grid two">
			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">加入申请</h3>
				{#each overview.joinRequests as request}
					<div class="material-item" style="margin-bottom:8px"><div><strong>{request.note || '申请加入企业'}</strong><small>{fmtDate(request.created_at)}</small></div><span class="tag orange">待审批</span></div>
				{:else}<div class="empty" style="padding:16px">暂无加入申请。</div>{/each}
				<h3 style="margin:16px 0 8px;color:var(--ink)">退出申请</h3>
				{#each overview.exitRequests as request}
					<div class="material-item" style="margin-bottom:8px"><div><strong>{request.note || '申请退出企业'}</strong><small>{fmtDate(request.created_at)}</small></div><span class="tag orange">待审批</span></div>
				{:else}<div class="empty" style="padding:16px">暂无退出申请。</div>{/each}
			</div>
			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">已发送邀请</h3>
				{#each overview.invitations as request}
					<div class="material-item" style="margin-bottom:8px"><div><strong>{request.note || '邀请加入企业'}</strong><small>{fmtDate(request.created_at)}</small></div><span class="tag gray">待确认</span></div>
				{:else}<div class="empty" style="padding:16px">暂无待确认邀请。</div>{/each}
			</div>
		</div>
	{/if}
</div>
