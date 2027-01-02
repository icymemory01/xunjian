<script>
	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
</script>

<svelte:head><title>登录 · 寻建</title></svelte:head>

<div class="container page-wrap" style="max-width:520px">
	<div class="form-card">
		<div class="eyebrow">ACCOUNT</div>
		<h1 style="margin:0 0 6px;font-family:'Microsoft YaHei',sans-serif;color:var(--ink)">登录寻建</h1>
		<p style="margin:0 0 18px;color:var(--muted);font-size:11px;line-height:1.7">使用手机号或邮箱 + 密码登录。个人、企业负责人、平台管理员和总管理均使用同一账号体系。</p>

		{#if data?.resetDone}<div class="flash success">密码已重置，请使用新密码登录。</div>{/if}
		{#if form?.error}
			<div class="flash error">{form.error}</div>
		{/if}

		<form method="POST" class="form-grid" style="grid-template-columns:1fr">
			<label class="form-field">
				<span>手机号 / 邮箱</span>
				<input name="identifier" type="text" value={form?.identifier || ''} placeholder="请输入手机号或邮箱" autocomplete="username" required />
			</label>
			<label class="form-field">
				<span>密码</span>
				<input name="password" type="password" placeholder="请输入密码" autocomplete="current-password" required />
			</label>
			<div class="form-actions" style="justify-content:flex-start">
				<button class="btn btn-primary btn-md" type="submit">登录</button>
				<a class="btn btn-outline btn-md" href="/auth/register">注册账号</a>
				<a class="btn btn-ghost btn-md" href="/">先逛逛平台</a>
			</div>
		</form>
		<div class="btn-row" style="margin-top:14px">
			<a class="btn btn-ghost btn-sm" href="/auth/code">手机验证码登录</a>
			<a class="btn btn-ghost btn-sm" href="/auth/reset">忘记密码</a>
		</div>

		<div class="notice blue" style="margin-top:16px">
			登录后可使用项目发布、报价、锁定供货、企业工作区和管理员工作台。企业账号需要企业审核通过后才能进入企业工作区。
		</div>
	</div>
</div>
