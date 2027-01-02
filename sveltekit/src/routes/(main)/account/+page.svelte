<script>
	/** @type {{ data: any }} */
	let { data } = $props();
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
			</div>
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
				<div class="btn-row" style="margin-top:12px"><a class="btn btn-primary btn-sm" href="/enterprise">查看企业后台</a></div>
			{:else}
				<div class="empty">当前是个人账号，未加入企业。</div>
			{/if}
		</div>
	</div>
</div>
