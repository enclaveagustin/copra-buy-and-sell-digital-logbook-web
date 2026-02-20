using CopraLogbook.Application.DTOs;

namespace CopraLogbook.UnitTests.DTOs;

public class PagedResponseTests
{
    [Fact]
    public void TotalPages_ShouldCalculateCorrectly()
    {
        var response = new PagedResponse<string>(["a", "b"], 10, 1, 3);

        Assert.Equal(4, response.TotalPages); // ceil(10/3) = 4
    }

    [Fact]
    public void TotalPages_ExactlyDivisible_ShouldBeExact()
    {
        var response = new PagedResponse<string>(["a"], 20, 1, 5);

        Assert.Equal(4, response.TotalPages); // 20/5 = 4
    }

    [Fact]
    public void TotalPages_SinglePage_ShouldBeOne()
    {
        var response = new PagedResponse<string>(["a", "b", "c"], 3, 1, 20);

        Assert.Equal(1, response.TotalPages);
    }

    [Fact]
    public void TotalPages_EmptyResult_ShouldBeZero()
    {
        var response = new PagedResponse<string>([], 0, 1, 20);

        Assert.Equal(0, response.TotalPages);
    }

    [Fact]
    public void PagedRequest_Defaults()
    {
        var request = new PagedRequest();

        Assert.Equal(1, request.Page);
        Assert.Equal(20, request.PageSize);
        Assert.Null(request.Search);
    }
}
