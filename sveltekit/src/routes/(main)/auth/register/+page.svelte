<script>
	/** @type {{ form?: any }} */
	let { form } = $props();
	const values = $derived(form?.values || {});
</script>

<svelte:head><title>注册 · 寻建</title></svelte:head>

<div class="container page-wrap" style="max-width:620px">
	<div class="form-card">
		<div class="eyebrow">REGISTER</div>
		<h1 style="margin:0 0 6px;font-family:'Microsoft YaHei',sans-serif;color:var(--ink)">注册个人账号</h1>
		<p style="margin:0 0 18px;color:var(--muted);font-size:11px;line-height:1.7">个人注册需填写手机号、邮箱、验证码和密码。注册后可发布项目、申请加入企业，或在个人中心申请平台管理员。</p>
		{#if form?.error}<div class="flash error">{form.error}</div>{/if}
		{#if form?.info}<div class="flash success">{form.info} {#if form.demoCode}验证码：<strong>{form.demoCode}</strong>{/if}</div>{/if}

		<form method="POST" action="?/requestCode" class="form-grid" style="grid-template-columns:1fr 1fr;align-items:end;margin-bottom:18px">
			<label class="form-field"><span>手机号</span><input name="phone" value={form?.phone || values.phone || ''} placeholder="11 位手机号" required /></label>
			<button class="btn btn-outline btn-sm" type="submit" style="height:38px">获取验证码</button>
		</form>

		<form method="POST" action="?/register" class="form-grid">
			<label class="form-field"><span>姓名</span><input name="name" value={values.name || ''} placeholder="真实姓名" required /></label>
			<label class="form-field"><span>手机号</span><input name="phone" value={form?.phone || values.phone || ''} placeholder="11 位手机号" required /></label>
			<label class="form-field"><span>邮箱</span><input name="email" type="email" value={values.email || ''} placeholder="name@example.com" required /></label>
			<label class="form-field"><span>所在城市</span><input name="city" value={values.city || '杭州'} placeholder="杭州" /></label>
			<label class="form-field"><span>验证码</span><input name="code" inputmode="numeric" maxlength="6" placeholder="6 位验证码" required /></label>
			<label class="form-field"><span>密码</span><input name="password" type="password" autocomplete="new-password" placeholder="8-64 位，含字母和数字" required /></label>
			<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start">
				<button class="btn btn-primary btn-md" type="submit">注册并登录</button>
				<a class="btn btn-ghost btn-md" href="/auth">已有账号，去登录</a>
			</div>
		</form>
		<div class="notice blue" style="margin-top:16px">当前验证码为演示模式：点击“获取验证码”后，验证码会直接显示在页面上；接入阿里云短信后改为真实发送。</div>
	</div>
</div>
