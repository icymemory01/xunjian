<script>
	import XUNJIAN from '#lib/data.js';

	/** @type {{ form?: any, data: any }} */
	let { form, data } = $props();
	const values = $derived(form?.values || {});
</script>

<svelte:head><title>发布项目需求 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">PUBLISH</div>
			<h1>发布项目需求</h1>
			<p>项目提交后进入平台人工核验。材料需求会拆成明细，由平台匹配已核验供应商；高安全项目不能选择急售采购通道。</p>
		</div>
	</div>

	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<form method="POST" enctype="multipart/form-data" class="form-card">
		<div class="form-grid">
			<label class="form-field span-2"><span>项目名称</span><input name="name" value={values.name || ''} placeholder="例如：杭州临平某产业园二期" required /></label>
			<label class="form-field"><span>城市</span><select name="city" required><option value="">请选择城市</option>{#each Object.keys(XUNJIAN.cities) as city}<option value={city} selected={values.city === city}>{city}</option>{/each}</select></label>
			<label class="form-field"><span>区县</span><input name="district" value={values.district || ''} placeholder="例如：临平" /></label>
			<label class="form-field"><span>施工阶段</span><select name="stage" required><option value="">请选择阶段</option>{#each XUNJIAN.stages as stage}<option value={stage} selected={values.stage === stage}>{stage}</option>{/each}</select></label>
			<label class="form-field"><span>安全 / 风险等级</span><select name="riskLevel"><option value="low" selected={!values.riskLevel || values.riskLevel === 'low'}>低安全</option><option value="medium" selected={values.riskLevel === 'medium'}>一般安全</option><option value="high" selected={values.riskLevel === 'high'}>高安全</option></select></label>
			<label class="form-field"><span>采购通道</span><select name="procurementType"><option value="normal" selected={!values.procurementType || values.procurementType === 'normal'}>普通采购</option><option value="urgent" selected={values.procurementType === 'urgent'}>急售采购</option></select></label>
			<label class="form-field"><span>预算（万元）</span><input name="budgetWan" type="number" min="0.1" step="0.1" value={values.budgetWan || ''} required /></label>
			<label class="form-field"><span>截止日期</span><input name="deadline" type="date" value={values.deadline || ''} required /></label>
			<label class="form-field span-2"><span>项目说明</span><textarea name="description" rows="3" placeholder="项目位置、建设内容、供货要求等">{values.description || ''}</textarea></label>
			<label class="form-field span-2"><span>标书 / 附件（PDF、DOC、DOCX、图片，单个不超过 10MB）</span><input name="bidFiles" type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" /></label>
		</div>

		<div class="section-title"><h2>材料需求</h2><span class="tag">至少 1 项</span></div>
		{#each [1, 2, 3, 4] as index}
			<div class="form-grid" style="margin-bottom:12px">
				<label class="form-field"><span>材料 {index}</span><select name={'materialCategory' + index}><option value="">不填写</option>{#each Object.keys(XUNJIAN.catalog) as category}<option value={category} selected={values['materialCategory' + index] === category}>{category}</option>{/each}</select></label>
				<label class="form-field"><span>规格</span><input name={'materialSpec' + index} value={values['materialSpec' + index] || ''} placeholder="例如：HRB400E Φ20" /></label>
				<label class="form-field"><span>数量</span><input name={'materialQuantity' + index} type="number" min="0" step="0.01" value={values['materialQuantity' + index] || ''} /></label>
				<label class="form-field"><span>目标单价（元）</span><input name={'materialTargetPrice' + index} type="number" min="0" step="0.01" value={values['materialTargetPrice' + index] || ''} /></label>
			</div>
		{/each}

		<div class="notice blue">发布后项目会进入待核验状态；平台管理员审核通过后，项目才会出现在项目大厅和匹配结果中。</div>
		<div class="form-actions">
			<a class="btn btn-ghost btn-md" href="/projects">取消</a>
			<button class="btn btn-primary btn-md" type="submit">提交项目</button>
		</div>
	</form>
</div>
