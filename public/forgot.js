console.log('Hi')

document.getElementById('form').addEventListener('submit', async (e) => {
    e.preventDefault()

    const tsv = document.getElementById('tsv').value
    const msv = document.getElementById('msv').value
    const mailsv = document.getElementById('mailsv').value

    try {
        const res = await fetch(`http://localhost:3000/forgot`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ tsv, msv, mailsv }),
        })

        if (res.ok) {
            alert('Yêu cầu dã được gửi')
        } else {
            alert("Sai thông tin, vui lòng nhập lại");
        }
    } catch (error) {
        console.error("Error:", error);
        alert("Lỗi");
    }
})