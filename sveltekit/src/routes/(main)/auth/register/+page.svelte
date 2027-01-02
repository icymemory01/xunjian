<script>
	/** @type {{ form?: any }} */
	let { form } = $props();
	const values = $derived(form?.values || {});
	const role = $derived(form?.role || values.role || 'individual');
</script>

<svelte:head><title>注册 · 寻建</title></svelte:head>

<div class="container page-wrap" style="max-width:680px">
	<div class="form-card">
		<div class="eyebrow">REGISTER</div>
		<h1 style="margin:0 0 6px;font-family:'Microsoft YaHei',sans-serif;color:var(--ink)">注册账号</h1>
		<p style="margin:0 0 18px;color:var(--muted);font-size:11px;line-height:1.7">个人注册后可发布项目、创建或加入企业；企业注册新企业时需等待平台审核 / 评级。验证码发送到手机号，邮箱不发送验证码。</p>
		{#if form?.error}<div class="flash error">{form.error}</div>{/if}
		{#if form?.info}<div class="flash success">{form.info} {#if form.demoCode}验证码：<strong>{form.demoCode}</strong>{/if}</div>{/if}

		<form method="POST" action="?/register" class="form-grid">
			<label class="form-field"><span>账号类型</span><select name="role"><option value="individual" selected={role === 'individual'}>个人账号</option><option value="enterprise" selected={role === 'enterprise'}>企业账号</option></select></label>
			<label class="form-field"><span>姓名 / 负责人姓名</span><input name="name" value={values.name || ''} placeholder="真实姓名" required /></label>
			<label class="form-field"><span>手机号</span><input name="phone" value={form?.phone || values.phone || ''} placeholder="11 位手机号" required /></label>
			<label class="form-field"><span>邮箱</span><input name="email" type="email" value={values.email || ''} placeholder="name@example.com" required /></label>
			<label class="form-field"><span>所在城市</span><input name="city" value={values.city || '杭州'} placeholder="杭州" /></label>
			<label class="form-field"><span>验证码</span><input name="code" inputmode="numeric" maxlength="6" placeholder="6 位验证码" required /></label>
			<label class="form-field"><span>密码</span><input name="password" type="password" autocomplete="new-password" placeholder="8-64 位，含字母和数字" required /></label>
			<label class="form-field"><span>企业名称（企业注册时填写）</span><input name="companyName" value={values.companyName || ''} placeholder="例如：杭州启衡建材有限公司" /></label>
			<label class="form-field"><span>统一社会信用代码（企业注册时填写）</span><input name="creditCode" maxlength="18" value={values.creditCode || ''} placeholder="18 位字母或数字" /></label>
			<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start">
				<button class="btn btn-outline btn-md" type="submit" formaction="?/requestCode" formnovalidate>获取验证码</button>
				<button class="btn btn-primary btn-md" type="submit">注册并登录</button>
				<a class="btn btn-ghost btn-md" href="/auth">已有账号，去登录</a>
			</div>
		</form>
		<div class="notice blue" style="margin-top:16px">当前验证码为演示模式：点击“获取验证码”后，验证码会直接显示在页面上。企业注册填写已存在的统一社会信用代码时，将作为待审批成员加入该企业。</div>
	</div>
</div>
