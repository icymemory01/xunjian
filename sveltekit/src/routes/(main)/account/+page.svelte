<script>
	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const user = $derived(data.user);
</script>

<svelte:head><title>个人中心 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">ACCOUNT</div>
			<h1>个人中心</h1>
			<p>管理账号身份、企业关系和平台权限。</p>
		</div>
		<form method="POST" action="/auth/logout"><button class="btn btn-outline btn-md" type="submit">退出登录</button></form>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<div class="card-grid two">
		<div class="form-card">
			<h2 style="margin:0 0 12px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">账号信息</h2>
			<dl class="kv-list">
				<dt>姓名</dt><dd>{user.name}</dd>
				<dt>角色</dt><dd>{user.role === 'enterprise' ? '企业负责人' : '个人'}</dd>
				<dt>手机号</dt><dd>{user.phone || '—'}</dd>
				<dt>邮箱</dt><dd>{user.email || '—'}</dd>
				<dt>所在城市</dt><dd>{user.city || '—'}</dd>
				<dt>账号</dt><dd>{user.account}</dd>
				<dt>管理员申请</dt><dd>{user.adminRequestStatus === 'pending' ? '待总管理审批' : user.adminRequestStatus === 'approved' ? '已通过' : user.isAdmin ? '平台管理员' : '未申请'}</dd>
			</dl>
			<div class="btn-row" style="margin-top:14px">
				{#if user.isAdmin}<a class="btn btn-primary btn-sm" href="/workbench">进入工作台</a>{/if}
				{#if user.role === 'enterprise'}<a class="btn btn-outline btn-sm" href="/enterprise">进入企业后台</a>{/if}
				<a class="btn btn-ghost btn-sm" href="/publish">发布项目</a>
				<a class="btn btn-ghost btn-sm" href="/auth/sso-jishou">联动登录急售区</a>
			</div>
			{#if user.role === 'individual' && !user.isAdmin && user.adminRequestStatus !== 'pending'}
				<form method="POST" action="?/applyAdmin" style="margin-top:12px">
					<button class="btn btn-outline btn-sm" type="submit">申请平台管理员</button>
				</form>
			{/if}
		</div>

		<div class="form-card">
			<h2 style="margin:0 0 12px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">企业身份</h2>
			{#if user.enterprise}
				<dl class="kv-list">
					<dt>企业名称</dt><dd>{user.enterprise.name}</dd>
					<dt>统一社会信用代码</dt><dd>{user.enterprise.creditCode || '—'}</dd>
					<dt>审核状态</dt><dd>{user.enterprise.status}</dd>
					<dt>信用等级</dt><dd>{user.enterprise.creditGrade || '待评级'}</dd>
					<dt>信用评分</dt><dd>{user.enterprise.creditScore ?? '—'}</dd>
				</dl>
				<div class="notice blue" style="margin-top:14px">
					{#if user.enterprise.status === 'active'}企业工作区已开放，可共享查看本企业的项目、供应商、货源、报价与锁定记录。{:else}企业仍未生效：待平台审核 / 评级期间，企业功能关闭。{/if}
				</div>
				<div class="btn-row" style="margin-top:12px">
					<a class="btn btn-primary btn-sm" href="/enterprise">查看企业后台</a>
					{#if user.role === 'enterprise' && user.enterprise?.status === 'active' && user.enterpriseRole !== 'primary'}
						<form method="POST" action="?/requestExit"><button class="btn btn-outline btn-sm" type="submit">申请退出企业</button></form>
					{/if}
				</div>
			{:else}
				<div class="notice blue">当前是个人账号，未加入企业。可以创建新企业，或输入统一社会信用代码申请加入已有企业。</div>
				<div class="section-title"><h2 style="font-size:15px">创建企业</h2></div>
				<form method="POST" action="?/createEnterprise" class="form-grid">
					<label class="form-field span-2"><span>企业名称</span><input name="name" placeholder="例如：杭州启衡建材有限公司" required /></label>
					<label class="form-field"><span>统一社会信用代码</span><input name="creditCode" maxlength="18" placeholder="18 位字母或数字" required /></label>
					<label class="form-field"><span>所在城市</span><input name="city" value={user.city || '杭州'} /></label>
					<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">创建企业并等待审核</button></div>
				</form>
				<div class="section-title"><h2 style="font-size:15px">申请加入企业</h2></div>
				<form method="POST" action="?/joinEnterprise" class="form-grid">
					<label class="form-field span-2"><span>统一社会信用代码</span><input name="creditCode" maxlength="18" placeholder="输入已有企业的 18 位统一社会信用代码" required /></label>
					<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-outline btn-sm" type="submit">提交加入申请</button></div>
				</form>
			{/if}
		</div>
	</div>

	{#if data.invitations?.length}
		<div class="section-title"><h2>企业邀请</h2><span class="tag orange">{data.invitations.length} 条</span></div>
		<div class="card-grid two">
			{#each data.invitations as invite}
				<div class="form-card">
					<h3 style="margin:0 0 6px;color:var(--ink)">{invite.enterprise_name}</h3>
					<p style="margin:0 0 8px;color:var(--muted);font-size:11px">{invite.note || '邀请加入企业负责人团队'}</p>
					<div class="btn-row">
						<form method="POST" action="?/respondInvite"><input type="hidden" name="id" value={invite.id} /><input type="hidden" name="decision" value="accept" /><button class="btn btn-primary btn-sm" type="submit">接受邀请</button></form>
						<form method="POST" action="?/respondInvite"><input type="hidden" name="id" value={invite.id} /><input type="hidden" name="decision" value="reject" /><button class="btn btn-danger btn-sm" type="submit">拒绝</button></form>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	{#if data.pendingRequests?.length}
		<div class="section-title"><h2>待审批申请</h2><span class="tag orange">{data.pendingRequests.length} 条</span></div>
		<div class="card-grid two">
			{#each data.pendingRequests as request}
				<div class="form-card">
					<h3 style="margin:0 0 6px;color:var(--ink)">{request.enterprise_name}</h3>
					<p style="margin:0 0 8px;color:var(--muted);font-size:11px">{request.kind === 'join' ? '加入申请' : '退出申请'} · {request.note || ''}</p>
					<form method="POST" action="?/cancelRequest"><input type="hidden" name="id" value={request.id} /><button class="btn btn-outline btn-sm" type="submit">取消申请</button></form>
				</div>
			{/each}
		</div>
	{/if}
</div>
